import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, ChevronRight, TrendingUp, ArrowUpRight, ArrowDownRight,
  Activity, CheckCircle2, Award, Sparkles, Coins, Download
} from 'lucide-react';
import AppleNav from './AppleNav';
import AppleFooter from './AppleFooter';
import { useAppLanguage } from '../utils/translations';
import { useTheme } from '../context/ThemeContext';
import { APP_CONFIG } from '../config/appConfig';

interface WalletWelcomeProps {
  onSelectCreate: () => void;
  onSelectImport: () => void;
  onNavigateTab?: (tab: string, filter?: string) => void;
  activeWallet?: any;
  onNavigateHome?: () => void;
}

interface BinanceTicker {
  symbol: string;
  name: string;
  pair: string;
  price: number;
  change: number;
  flash?: 'up' | 'down' | null;
}

const INITIAL_BINANCE_TICKERS: BinanceTicker[] = [
  { symbol: "BTC", name: "Bitcoin", pair: "BTC/USDT", price: 86080.00, change: 0.91 },
  { symbol: "ETH", name: "Ethereum", pair: "ETH/USDT", price: 2716.50, change: 0.58 },
  { symbol: "SOL", name: "Solana", pair: "SOL/USDT", price: 120.85, change: -0.29 },
  { symbol: "BNB", name: "BNB Chain", pair: "BNB/USDT", price: 790.40, change: 0.23 }
];

export default function WalletWelcome({ 
  onSelectCreate, 
  onSelectImport, 
  onNavigateTab,
  activeWallet,
  onNavigateHome
}: WalletWelcomeProps) {
  const { t, isRtl, lang } = useAppLanguage();
  const { theme } = useTheme();

  // Hidden Add Existing Wallet state unlocked by clicking MAFAD 6 times
  const [showExistingWallet, setShowExistingWallet] = useState(() => {
    try {
      return sessionStorage.getItem('mafad_show_existing_wallet') === 'true';
    } catch {
      return false;
    }
  });
  const [mafadClicks, setMafadClicks] = useState(0);

  const handleMafadClick = () => {
    setMafadClicks(prev => {
      const next = prev + 1;
      if (next >= 6) {
        setShowExistingWallet(true);
        try {
          sessionStorage.setItem('mafad_show_existing_wallet', 'true');
        } catch {}
      }
      return next;
    });
  };

  // Binance Live real-time pricing state
  const [binanceTickers, setBinanceTickers] = useState<BinanceTicker[]>(INITIAL_BINANCE_TICKERS);
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(true);
  const prevPricesRef = useRef<Record<string, number>>({});

  useEffect(() => {
    let isMounted = true;

    const fetchBinancePrices = async () => {
      try {
        let fetchedData: any[] | null = null;

        // 1. Try our fast backend proxy
        try {
          const res = await fetch('/api/binance-live');
          if (res.ok) {
            fetchedData = await res.json();
          }
        } catch {
          // fallback to direct API
        }

        // 2. Direct public Binance Vision mirror fallback
        if (!fetchedData || !Array.isArray(fetchedData) || fetchedData.length === 0) {
          try {
            const direct = await fetch(
              'https://data-api.binance.vision/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22,%22SOLUSDT%22,%22BNBUSDT%22%5D'
            );
            if (direct.ok) {
              const raw = await direct.json();
              if (Array.isArray(raw)) {
                fetchedData = raw.map(item => ({
                  symbol: item.symbol.replace('USDT', ''),
                  price: parseFloat(item.lastPrice),
                  change: parseFloat(item.priceChangePercent)
                }));
              }
            }
          } catch {
            // fallback
          }
        }

        if (fetchedData && Array.isArray(fetchedData) && isMounted) {
          setIsLiveConnected(true);
          setBinanceTickers(prev => prev.map(item => {
            const match = fetchedData!.find((d: any) => 
              d.symbol === item.symbol || d.symbol === item.pair.replace('/', '')
            );
            if (match && typeof match.price === 'number' && !isNaN(match.price)) {
              const oldPrice = prevPricesRef.current[item.symbol] || item.price;
              const flash = match.price > oldPrice ? 'up' : match.price < oldPrice ? 'down' : null;
              prevPricesRef.current[item.symbol] = match.price;
              return {
                ...item,
                price: match.price,
                change: typeof match.change === 'number' ? match.change : item.change,
                flash
              };
            }
            return item;
          }));
        }
      } catch (err) {
        console.warn("Binance live ticker poll notice:", err);
      }
    };

    fetchBinancePrices();
    const interval = setInterval(fetchBinancePrices, 3500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const formatPrice = (price: number) => {
    if (price >= 1000) {
      return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${price.toFixed(2)}`;
  };

  const handlePlanClick = () => {
    if (activeWallet && onNavigateTab) {
      onNavigateTab('accounts');
    } else {
      onSelectCreate();
    }
  };

  // 4 Deposit / Staking Plans - Styled strictly with Apple's signature blue
  const DEPOSIT_PLANS = [
    {
      id: 'plan-1m',
      badge: '1-Month',
      badgeColor: 'bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] border-blue-500/20',
      tagColor: 'text-[#0071e3] dark:text-[#2997ff]',
      btnClass: 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-sm',
      title: t.plan1mTitle,
      apy: '14.5%',
      yieldType: t.dailyYieldTag,
      minAmount: '1,000 USDT',
      desc: lang === 'ps' 
        ? 'د ټیتر ورځنۍ ګټه د اصلي پانګې تضمین سره.' 
        : lang === 'fa' 
        ? 'سود روزشمار با تضمین اصل سرمایه.' 
        : 'Daily yield with principal protection.',
      features: lang === 'ps' 
        ? ['ورځنۍ اتومات ګټه', '۱۰۰٪ تضمین شوی اصل', 'د دورې پای کې ایستل']
        : lang === 'fa' 
        ? ['واریز روزشمار سود', '۱۰۰٪ اصل سرمایه تضمین‌شده', 'تسویه بدون جریمه']
        : ['Daily Yield Payout', '100% Principal Protection', 'Instant Settlement']
    },
    {
      id: 'plan-3m',
      badge: '3-Month',
      badgeColor: 'bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] border-blue-500/20',
      tagColor: 'text-[#0071e3] dark:text-[#2997ff]',
      btnClass: 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-sm',
      title: t.plan3mTitle,
      apy: '19.8%',
      yieldType: t.quarterlyYieldTag,
      minAmount: '500 USDT',
      desc: lang === 'ps' 
        ? 'فصلي ګټه د اصلي پانګې تضمین سره.' 
        : lang === 'fa' 
        ? 'سود فصلی تصاعدی با واریز مستقیم.' 
        : 'Quarterly compound yield.',
      features: lang === 'ps' 
        ? ['فصلي مرکبه ګټه', 'مستقیم واریز بیلانس ته', 'د نقدینګۍ لومړیتوب']
        : lang === 'fa' 
        ? ['سود فصلی تصاعدی', 'واریز مستقیم به حساب', 'پوشش استخر نقدینگی']
        : ['Compound Yield', 'Direct Wallet Credit', 'Liquidity Priority']
    },
    {
      id: 'plan-6m',
      badge: '6-Month',
      badgeColor: 'bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] border-blue-500/20',
      tagColor: 'text-[#0071e3] dark:text-[#2997ff]',
      btnClass: 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-sm',
      title: t.plan6mTitle,
      apy: '25.5%',
      yieldType: t.semiAnnualYieldTag,
      minAmount: '500 USDT',
      desc: lang === 'ps' 
        ? 'نیم کلنه لوړه ګټه د استخر په لومړیتوب کې.' 
        : lang === 'fa' 
        ? 'سود نیم‌سالانه با اولویت استخر نقدینگی.' 
        : 'Semi-annual institutional staking.',
      features: lang === 'ps' 
        ? ['ځانګړې لوړه ګټه', 'د استخرونو تایید', 'د ملاتړ لومړیتوب']
        : lang === 'fa' 
        ? ['سود ممتاز ۲۵.۵٪', 'تاییدیه قرارداد هوشمند', 'پشتیبانی VIP']
        : ['Prime 25.5% Yield', 'Smart Contract Escrow', 'Priority Queue']
    },
    {
      id: 'plan-12m',
      badge: '12-Month',
      badgeColor: 'bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] border-blue-500/20',
      tagColor: 'text-[#0071e3] dark:text-[#2997ff]',
      btnClass: 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-sm',
      title: t.plan12mTitle,
      apy: '32.0%',
      yieldType: t.vipYieldTag,
      minAmount: '500 USDT',
      desc: lang === 'ps' 
        ? 'کلنۍ اعظمي ګټه د بیمې صندوق پوښښ سره.' 
        : lang === 'fa' 
        ? 'حداکثر سود سالانه با پوشش صندوق بیمه.' 
        : 'Maximum VIP annual yield.',
      features: lang === 'ps' 
        ? ['اعظمي کلنۍ ګټه ۳۲٪', 'د بیمې صندوق پوښښ', 'ځانګړی سلاکار']
        : lang === 'fa' 
        ? ['حداکثر سود ۳۲٪ سالانه', 'پوشش صندوق محافظت دارایی', 'مدیر حساب اختصاصی']
        : ['Max 32% APY', 'Reserve Fund Insurance', 'Dedicated Manager']
    }
  ];

  return (
    <div className={`flex flex-col min-h-screen font-sans selection:bg-[#2997ff] selection:text-white transition-colors ${
      theme === 'light' ? 'bg-white text-[#1d1d1f]' : 'bg-black text-[#f5f5f7]'
    }`} dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Official Apple Global Navigation Bar */}
      <AppleNav 
        activeWallet={activeWallet}
        onNavigateHome={onNavigateHome}
        onOpenCreate={onSelectCreate}
        onOpenImport={onSelectImport}
        onNavigateTab={onNavigateTab}
        onMafadBrandClick={handleMafadClick}
      />

      {/* Apple Announcement Ribbon */}
      <div className={`w-full border-b py-2.5 px-4 text-center text-xs transition-colors ${
        theme === 'light' ? 'bg-[#f5f5f7] border-[#e5e5ea] text-[#1d1d1f]' : 'bg-[#161617] border-[#333336]/40 text-[#d2d2d7]'
      }`}>
        <span>{t.welcomeRibbon} </span>
        <button 
          onClick={onSelectCreate}
          className="text-[#2997ff] hover:underline inline-flex items-center gap-1 font-medium mx-1 cursor-pointer"
        >
          {t.getStarted} <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Main Apple Hero Section: Multi-Asset Terminal */}
      <section className="relative w-full pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden flex flex-col items-center justify-center text-center px-4 sm:px-6">
        
        {/* Apple Super-Headlines */}
        <div className="max-w-4xl mx-auto space-y-3 z-10">
          <p className={`text-sm md:text-base font-semibold tracking-wider uppercase font-sans ${
            theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
          }`}>
            {t.heroSuper}
          </p>
          <h1 className={`text-4xl sm:text-6xl md:text-7xl font-semibold tracking-tight font-sans ${
            theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
          }`}>
            {t.heroH1}
          </h1>
          <p className={`text-xl sm:text-2xl md:text-3xl font-medium tracking-tight mt-1 ${
            theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
          }`}>
            {t.heroSub}
          </p>

          {/* Apple Action CTA Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-6 pb-2">
            <button
              onClick={onSelectCreate}
              id="btn-get-started"
              className="px-8 py-3 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-sm sm:text-base rounded-full transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg cursor-pointer flex items-center gap-2"
            >
              <span>{t.getStarted}</span>
              <ChevronRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
            <a
              href={APP_CONFIG.apkDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="btn-download-app"
              download={APP_CONFIG.apkFileName}
              className={`px-7 py-3 font-medium text-sm sm:text-base rounded-full transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] shadow-sm cursor-pointer flex items-center gap-2 border ${
                theme === 'light'
                  ? 'bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-slate-300'
                  : 'bg-[#1c1c1e] hover:bg-[#2c2c2e] text-white border-white/15'
              }`}
            >
              <Download className="w-4 h-4 text-[#0071e3] dark:text-[#2997ff]" />
              <span>
                {lang === 'fa' ? 'دانلود برنامه' : lang === 'ps' ? 'د اپلیکیشن ډاونلوډ' : 'Download App'}
              </span>
            </a>
            {showExistingWallet && (
              <button
                onClick={onSelectImport}
                id="btn-import-wallet"
                className={`px-6 py-2.5 font-medium text-sm rounded-full transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer animate-fade-in ${
                  theme === 'light' 
                    ? 'bg-black/5 hover:bg-black/10 text-[#1d1d1f] border border-black/15' 
                    : 'bg-white/10 hover:bg-white/15 text-[#f5f5f7] border border-white/20'
                }`}
              >
                {t.addExistingWallet}
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-6 pt-2 text-xs">
            <button onClick={onSelectCreate} className="text-[#2997ff] hover:underline flex items-center gap-1 cursor-pointer">
              {t.learnMore} <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Apple Device Frame & Live Terminal Preview */}
        <div className="w-full max-w-5xl mt-12 z-10 px-2 sm:px-4">
          <div className={`relative rounded-[2.5rem] p-3 sm:p-5 border transition-all shadow-none ${
            theme === 'light' 
              ? 'bg-gradient-to-b from-[#e5e5ea] via-[#f0f0f5] to-[#ffffff] border-slate-300' 
              : 'bg-gradient-to-b from-[#2a2a2c] via-[#1a1a1b] to-[#121213] border-[#424245]/60'
          }`}>
            
            {/* Top Notch */}
            <div className={`w-28 h-5 rounded-full mx-auto mb-4 flex items-center justify-center gap-2 border ${
              theme === 'light' ? 'bg-[#d1d1d6] border-slate-300' : 'bg-black border-white/10'
            }`}>
              <span className={`w-2 h-2 rounded-full ${theme === 'light' ? 'bg-[#b0b0b5]' : 'bg-[#1a1a1b]'}`}></span>
              <span className={`w-2.5 h-2.5 rounded-full border ${theme === 'light' ? 'bg-[#a0a0a5] border-slate-300' : 'bg-[#0d0d0e] border-white/10'}`}></span>
            </div>

            {/* Inner Display Screen */}
            <div className={`rounded-3xl p-4 sm:p-6 md:p-8 text-left border transition-all shadow-none ${
              theme === 'light' ? 'bg-white border-slate-200' : 'bg-[#111112] border-white/5'
            }`}>
              
              {/* Screen Top Bar */}
              <div className={`flex flex-wrap items-center justify-between gap-4 pb-5 border-b ${
                theme === 'light' ? 'border-slate-200' : 'border-[#222224]'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-[#2997ff] flex items-center justify-center text-white font-bold shrink-0 shadow-none">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div 
                      onClick={handleMafadClick}
                      className={`text-base font-semibold cursor-pointer select-none transition-colors ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}
                      title="MAFAD"
                    >
                      {t.terminalTitle}
                    </div>
                    <div className={`text-xs flex items-center gap-1.5 ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      {t.terminalSub}
                    </div>
                  </div>
                </div>

                {/* Live Status Badge */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span>{t.live || (lang === 'ps' ? 'ژوندی' : lang === 'fa' ? 'زنده' : 'Live')}</span>
                  </div>
                </div>
              </div>

              {/* 1. Live Market Ticker - Fetched Live from Binance Live */}
              <div className="my-6">
                <div className="flex items-center justify-between mb-2.5 px-1">
                  <div className="text-xs font-semibold text-[#86868b] uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t.live || (lang === 'ps' ? 'ژوندی' : lang === 'fa' ? 'زنده' : 'Live')}</span>
                  </div>
                  <div className="text-[10px] text-[#86868b] font-mono flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>{lang === 'ps' ? 'د ۲۴ ساعت بدلون' : lang === 'fa' ? 'نوسان ۲۴ ساعته' : '24h Ticker'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {binanceTickers.map((ticker) => {
                    const isPositive = ticker.change >= 0;
                    return (
                      <div 
                        key={ticker.symbol}
                        className={`p-3.5 rounded-2xl border transition-all duration-300 relative overflow-hidden group shadow-none ${
                          theme === 'light'
                            ? ticker.flash === 'up'
                              ? 'border-emerald-500 bg-emerald-50'
                              : ticker.flash === 'down'
                              ? 'border-rose-500 bg-rose-50'
                              : 'bg-[#fbfbfd] hover:bg-slate-50 border-slate-200 hover:border-slate-300'
                            : ticker.flash === 'up' 
                              ? 'border-emerald-500/60 bg-emerald-950/20' 
                              : ticker.flash === 'down' 
                              ? 'border-rose-500/60 bg-rose-950/20' 
                              : 'bg-[#1c1c1e] hover:bg-[#222225] border-white/5 hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-[11px] font-medium transition-colors ${
                            theme === 'light' ? 'text-[#6e6e73] group-hover:text-[#1d1d1f]' : 'text-[#86868b] group-hover:text-white'
                          }`}>
                            {ticker.name}
                          </span>
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                            theme === 'light' ? 'bg-black/5 text-[#6e6e73] border-black/10' : 'bg-white/[0.04] text-[#555558] border-white/5'
                          }`}>
                            {ticker.pair}
                          </span>
                        </div>

                        <div className={`text-base sm:text-lg font-semibold mt-1 font-mono tracking-tight ${
                          theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                        }`}>
                          {formatPrice(ticker.price)}
                        </div>

                        <div className={`text-[11px] font-medium flex items-center gap-1 mt-1 font-mono ${
                          isPositive ? 'text-emerald-500' : 'text-rose-500'
                        }`}>
                          {isPositive ? (
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3 shrink-0" />
                          )}
                          <span>{isPositive ? `+${ticker.change.toFixed(2)}%` : `${ticker.change.toFixed(2)}%`}</span>
                        </div>

                        {/* Subtle bottom accent line */}
                        <div className={`absolute bottom-0 left-0 right-0 h-0.5 opacity-30 ${
                          isPositive ? 'bg-emerald-500' : 'bg-rose-500'
                        }`} />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Guaranteed Staking Plans (پلان‌های سپرده‌گذاری تتر) */}
              <div className={`mt-8 pt-6 border-t ${theme === 'light' ? 'border-slate-200' : 'border-white/5'}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 px-1">
                  <div>
                    <div className={`text-xs sm:text-sm font-semibold uppercase tracking-wider flex items-center gap-2 ${
                      theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
                    }`}>
                      <Coins className="w-4 h-4 text-[#2997ff]" />
                      <span>{t.stakingPlansTitle}</span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                      {t.stakingPlansSub}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span className="text-[10px] bg-blue-500/10 text-[#0071e3] dark:text-[#2997ff] border border-blue-500/20 px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-[#0071e3] dark:text-[#2997ff]" />
                      <span>{lang === 'ps' ? '۱۰۰٪ تضمین شوې اصلي پانګه' : lang === 'fa' ? 'اصل سرمایه ۱۰۰٪ تضمین‌شده' : '100% Capital Guaranteed'}</span>
                    </span>
                  </div>
                </div>

                {/* 4 Staking Plan Cards - Matching 4-card format */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {DEPOSIT_PLANS.map((plan) => (
                    <div 
                      key={plan.id}
                      className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between group relative overflow-hidden shadow-none ${
                        theme === 'light'
                          ? 'bg-white hover:bg-[#fbfbfd] border-slate-200 hover:border-slate-300'
                          : 'bg-[#1c1c1e] hover:bg-[#202023] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div>
                        {/* Header badge & duration */}
                        <div className="flex items-center justify-between gap-1 mb-2.5">
                          <span className={`text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-md border ${plan.badgeColor}`}>
                            {plan.badge}
                          </span>
                          <span className={`text-[10px] font-mono ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>USDT</span>
                        </div>

                        {/* Plan title */}
                        <h4 className={`text-sm font-semibold transition-colors ${
                          theme === 'light' ? 'text-[#1d1d1f] group-hover:text-[#0071e3]' : 'text-white group-hover:text-[#2997ff]'
                        }`}>
                          {plan.title}
                        </h4>

                        {/* APY Display */}
                        <div className={`mt-2.5 pb-2.5 border-b flex items-baseline justify-between ${
                          theme === 'light' ? 'border-slate-200' : 'border-white/5'
                        }`}>
                          <div>
                            <div className={`text-2xl font-bold font-mono tracking-tight ${plan.tagColor}`}>
                              {plan.apy}
                            </div>
                            <div className={`text-[10px] font-medium mt-0.5 ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                              {plan.yieldType}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[9px] text-[#86868b] uppercase tracking-wider block">
                              {lang === 'ps' ? 'لږترلږه' : lang === 'fa' ? 'حداقل' : 'Min'}
                            </span>
                            <span className={`text-[11px] font-mono font-medium ${
                              theme === 'light' ? 'text-[#1d1d1f]' : 'text-white/90'
                            }`}>
                              {plan.minAmount}
                            </span>
                          </div>
                        </div>

                        {/* Plan Description */}
                        <p className={`text-[11px] mt-2.5 leading-relaxed min-h-[34px] ${
                          theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                        }`}>
                          {plan.desc}
                        </p>

                        {/* Features Bullet List */}
                        <div className="mt-3 space-y-1.5">
                          {plan.features.map((feature, idx) => (
                            <div key={idx} className={`flex items-center gap-1.5 text-[10px] ${
                              theme === 'light' ? 'text-[#333336]' : 'text-[#d2d2d7]'
                            }`}>
                              <CheckCircle2 className="w-3 h-3 text-[#0071e3] dark:text-[#2997ff] shrink-0" />
                              <span>{feature}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* CTA Button */}
                      <button
                        onClick={handlePlanClick}
                        className={`w-full mt-4 py-2 px-3 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1 ${plan.btnClass}`}
                      >
                        <span>{t.startStakingBtn}</span>
                        <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        </div>

      </section>

      {/* 2x2 Feature Bento Showcase */}
      <section className="w-full max-w-[1024px] mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          
          {/* Bento Card 1: Stocks */}
          <div className={`rounded-3xl p-8 border flex flex-col justify-between relative overflow-hidden group transition-all shadow-none ${
            theme === 'light' 
              ? 'bg-white border-slate-200 hover:border-slate-300' 
              : 'bg-[#161617] border-white/10 hover:border-white/20'
          }`}>
            <div className="space-y-2 z-10">
              <span className="text-xs font-medium text-[#2997ff] tracking-wider uppercase">{t.bento1Badge}</span>
              <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight whitespace-pre-line ${
                theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
              }`}>
                {t.bento1Title}
              </h2>
              <p className={`text-sm max-w-sm pt-2 ${
                theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
              }`}>
                {t.bento1Desc}
              </p>
            </div>
            <div className="pt-8 z-10">
              <button onClick={onSelectCreate} className="text-[#2997ff] hover:underline text-xs flex items-center gap-1 font-medium cursor-pointer">
                {t.bento1Btn} <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 rounded-full blur-2xl"></div>
          </div>

          {/* Bento Card 2: Forex */}
          <div className={`rounded-3xl p-8 border flex flex-col justify-between relative overflow-hidden group transition-all shadow-none ${
            theme === 'light' 
              ? 'bg-white border-slate-200 hover:border-slate-300' 
              : 'bg-[#161617] border-white/10 hover:border-white/20'
          }`}>
            <div className="space-y-2 z-10">
              <span className="text-xs font-medium text-emerald-400 tracking-wider uppercase">{t.bento2Badge}</span>
              <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight whitespace-pre-line ${
                theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
              }`}>
                {t.bento2Title}
              </h2>
              <p className={`text-sm max-w-sm pt-2 ${
                theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
              }`}>
                {t.bento2Desc}
              </p>
            </div>
            <div className="pt-8 z-10">
              <button onClick={onSelectCreate} className="text-[#2997ff] hover:underline text-xs flex items-center gap-1 font-medium cursor-pointer">
                {t.bento2Btn} <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div className="absolute -bottom-10 -right-10 w-48 h-48 bg-gradient-to-br from-emerald-500/10 to-blue-500/10 rounded-full blur-2xl"></div>
          </div>

          {/* Bento Card 3: Digital Currencies */}
          <div className={`rounded-3xl p-8 border flex flex-col justify-between relative overflow-hidden group transition-all shadow-none ${
            theme === 'light' 
              ? 'bg-white border-slate-200 hover:border-slate-300' 
              : 'bg-[#161617] border-white/10 hover:border-white/20'
          }`}>
            <div className="space-y-2 z-10">
              <span className="text-xs font-medium text-blue-400 tracking-wider uppercase">{t.bento3Badge}</span>
              <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight whitespace-pre-line ${
                theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
              }`}>
                {t.bento3Title}
              </h2>
              <p className={`text-sm max-w-sm pt-2 ${
                theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
              }`}>
                {t.bento3Desc}
              </p>
            </div>
            <div className="pt-8 z-10">
              <button onClick={onSelectCreate} className="text-[#2997ff] hover:underline text-xs flex items-center gap-1 font-medium cursor-pointer">
                {t.bento3Btn} <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

          {/* Bento Card 4: Strategic Investment */}
          <div className={`rounded-3xl p-8 border flex flex-col justify-between relative overflow-hidden group transition-all shadow-none ${
            theme === 'light' 
              ? 'bg-white border-slate-200 hover:border-slate-300' 
              : 'bg-[#161617] border-white/10 hover:border-white/20'
          }`}>
            <div className="space-y-2 z-10">
              <span className="text-xs font-medium text-purple-400 tracking-wider uppercase">{t.bento4Badge}</span>
              <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight whitespace-pre-line ${
                theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
              }`}>
                {t.bento4Title}
              </h2>
              <p className={`text-sm max-w-sm pt-2 ${
                theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
              }`}>
                {t.bento4Desc}
              </p>
            </div>
            <div className="pt-8 z-10">
              <button onClick={onSelectCreate} className="text-[#2997ff] hover:underline text-xs flex items-center gap-1 font-medium cursor-pointer">
                {t.bento4Btn} <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* Official Apple Footer on First/Welcome Page */}
      <AppleFooter 
        showCarouselIndicator={false}
        activeWallet={activeWallet}
        onNavigateTab={onNavigateTab}
        onOpenCreate={onSelectCreate}
        onOpenImport={onSelectImport}
      />
    </div>
  );
}
