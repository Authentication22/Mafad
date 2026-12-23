import React, { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useAppLanguage } from '../utils/translations';
import { useTheme } from '../context/ThemeContext';
import LegalModal, { LegalSectionKey } from './LegalModal';

interface AppleFooterProps {
  showCarouselIndicator?: boolean;
  onNavigateTab?: (tab: string, filter?: string, symbol?: string, action?: string) => void;
  onOpenCreate?: () => void;
  onOpenImport?: () => void;
  onOpenLegal?: (section: string) => void;
  activeWallet?: any;
}

export default function AppleFooter({ 
  showCarouselIndicator = true,
  onNavigateTab,
  onOpenCreate,
  onOpenImport,
  onOpenLegal,
  activeWallet
}: AppleFooterProps) {
  const { lang, t, isRtl } = useAppLanguage();
  const { theme } = useTheme();
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);

  // Legal Modal State
  const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
  const [activeLegalSection, setActiveLegalSection] = useState<LegalSectionKey>('terms');

  const handleOpenLegalModal = (section: LegalSectionKey) => {
    setActiveLegalSection(section);
    setIsLegalModalOpen(true);
    if (onOpenLegal) {
      onOpenLegal(section);
    }
  };

  // Central item action dispatcher
  const handleFooterItemClick = (item: string) => {
    const raw = item.toUpperCase();

    // 1. Legal & Compliance triggers
    if (raw.includes('شرایط') || raw.includes('ضوابط') || raw.includes('TERMS') || raw.includes('مقررات')) {
      handleOpenLegalModal('terms');
      return;
    }
    if (raw.includes('حریم') || raw.includes('PRIVACY') || raw.includes('محرمیت')) {
      handleOpenLegalModal('privacy');
      return;
    }
    if (raw.includes('ریسک') || raw.includes('RISK') || raw.includes('خطر')) {
      handleOpenLegalModal('risk');
      return;
    }
    if (raw.includes('انطباق') || raw.includes('COMPLIANCE')) {
      handleOpenLegalModal('compliance');
      return;
    }
    if (raw.includes('نقشه') || raw.includes('SITEMAP') || raw.includes('لارښود')) {
      handleOpenLegalModal('sitemap');
      return;
    }

    // 2. If user is guest and wants account creation/access
    if (!activeWallet) {
      if (raw.includes('IMPORT') || raw.includes('بازیابی') || raw.includes('بیک اپ')) {
        onOpenImport ? onOpenImport() : onOpenCreate?.();
      } else {
        onOpenCreate?.();
      }
      return;
    }

    // 3. Logged-in user routing:
    // Specific Stocks
    if (raw.includes('AAPL') || raw.includes('اپل')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'AAPL') : undefined;
      return;
    }
    if (raw.includes('NVDA') || raw.includes('انویدیا')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'NVDA') : undefined;
      return;
    }
    if (raw.includes('MSFT') || raw.includes('مایکروسافت')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'MSFT') : undefined;
      return;
    }
    if (raw.includes('TSLA') || raw.includes('تسلا')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'TSLA') : undefined;
      return;
    }
    if (raw.includes('AMZN') || raw.includes('آمازون')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'AMZN') : undefined;
      return;
    }
    if (raw.includes('GOOGL') || raw.includes('گوگل')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'GOOGL') : undefined;
      return;
    }
    if (raw.includes('META') || raw.includes('متا')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'META') : undefined;
      return;
    }
    if (raw.includes('سهم') || raw.includes('STOCK') || raw.includes('کسری')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks') : undefined;
      return;
    }

    // Forex & Commodities & Cryptos
    if (raw.includes('EUR/USD') || raw.includes('یورو')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'EUR/USD') : undefined;
      return;
    }
    if (raw.includes('GBP/USD') || raw.includes('پوند')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'GBP/USD') : undefined;
      return;
    }
    if (raw.includes('USD/JPY') || raw.includes('ین')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'USD/JPY') : undefined;
      return;
    }
    if (raw.includes('XAU/USD') || raw.includes('GOLD') || raw.includes('طلا') || raw.includes('سرو زرو')) {
      onNavigateTab ? onNavigateTab('trade', 'commodities', 'XAU/USD') : undefined;
      return;
    }
    if (raw.includes('BTC') || raw.includes('بیت‌کوین') || raw.includes('بټ‌کوین')) {
      onNavigateTab ? onNavigateTab('trade', 'crypto', 'BTC') : undefined;
      return;
    }
    if (raw.includes('ETH') || raw.includes('اتریوم') || raw.includes('ایتیریم')) {
      onNavigateTab ? onNavigateTab('trade', 'crypto', 'ETH') : undefined;
      return;
    }
    if (raw.includes('USDT') || raw.includes('تتر') || raw.includes('ټیتر')) {
      onNavigateTab ? onNavigateTab('accounts') : undefined;
      return;
    }
    if (raw.includes('اسپرد') || raw.includes('SPREAD') || raw.includes('اهرم') || raw.includes('LEVERAGE')) {
      onNavigateTab ? onNavigateTab('trade', 'forex') : undefined;
      return;
    }

    // AI Robot
    if (raw.includes('ربات') || raw.includes('ROBOT') || raw.includes('روبوټ') || raw.includes('هوشمند')) {
      onNavigateTab ? onNavigateTab('robot') : undefined;
      return;
    }

    // Trading platforms & charts
    if (raw.includes('ترمینال') || raw.includes('TERMINAL') || raw.includes('شمعی') || raw.includes('CANDLESTICK') || raw.includes('TRADINGVIEW') || raw.includes('دفترچه') || raw.includes('ORDER BOOK') || raw.includes('پوزیشن')) {
      onNavigateTab ? onNavigateTab('trade', 'all') : undefined;
      return;
    }

    // Earn & Staking
    if (raw.includes('EARN') || raw.includes('سپرده') || raw.includes('STAKING') || raw.includes('سود') || raw.includes('YIELD') || raw.includes('سبد') || raw.includes('PORTFOLIO') || raw.includes('صندوق') || raw.includes('FUND') || raw.includes('مرکب') || raw.includes('COMPOUND') || raw.includes('پانګون')) {
      onNavigateTab ? onNavigateTab('performance') : undefined;
      return;
    }

    // Accounts & MT5
    if (raw.includes('MT5') || raw.includes('متاتریدر') || raw.includes('میټا') || raw.includes('دمو') || raw.includes('DEMO') || raw.includes('حساب') || raw.includes('ACCOUNT') || raw.includes('بایننس') || raw.includes('BINANCE')) {
      onNavigateTab ? onNavigateTab('accounts') : undefined;
      return;
    }
    if (raw.includes('معرفی') || raw.includes('REFERRAL') || raw.includes('پاداش') || raw.includes('انعام')) {
      onNavigateTab ? onNavigateTab('accounts', undefined, undefined, 'referral') : undefined;
      return;
    }

    // Security & Profile
    if (raw.includes('KYC') || raw.includes('احراز هویت') || raw.includes('د هویت تایید') || raw.includes('2FA') || raw.includes('سخت‌افزاری') || raw.includes('SECURITY')) {
      onNavigateTab ? onNavigateTab('profile') : undefined;
      return;
    }

    // Support
    if (raw.includes('پشتیبانی') || raw.includes('SUPPORT') || raw.includes('ملاتړ') || raw.includes('چیټ') || raw.includes('CHAT') || raw.includes('تیکت') || raw.includes('TICKET') || raw.includes('دانش') || raw.includes('KNOWLEDGE')) {
      onNavigateTab ? onNavigateTab('support') : undefined;
      return;
    }

    // Fallback
    onNavigateTab ? onNavigateTab('accounts') : undefined;
  };

  // Localized Directory Columns
  const getDirectoryColumns = () => {
    if (lang === 'fa') {
      return [
        {
          title: "سهام و بازارها",
          items: [
            "شرکت اپل (AAPL)",
            "شرکت انویدیا (NVDA)",
            "شرکت مایکروسافت (MSFT)",
            "شرکت تسلا (TSLA)",
            "شرکت آمازون (AMZN)",
            "شرکت گوگل (GOOGL)",
            "شرکت متا (META)",
            "معاملات بدون کارمزد",
            "خرید کسری از سهام"
          ]
        },
        {
          title: "فارکس و رمزارزها",
          items: [
            "یورو / دلار (EUR/USD)",
            "پوند / دلار (GBP/USD)",
            "دلار / ین (USD/JPY)",
            "انس طلا (XAU/USD)",
            "بیت‌کوین (BTC)",
            "اتریوم (ETH)",
            "تتر (USDT)",
            "اسپرد خام ۰.۰ پیپ",
            "اهرم مالی ۱:۵۰۰"
          ]
        },
        {
          title: "پلتفرم‌های معاملاتی",
          items: [
            "ترمینال وب حرفه‌ای",
            "ربات معامله‌گر هوشمند",
            "اتصال متاتریدر ۵ (MT5)",
            "نمودارهای پیشرفته شمعی",
            "ابزارهای تحلیلی تریدینگ‌ویو",
            "اجرای سریع با یک کلیک",
            "مدیریت پوزیشن و ریسک",
            "دفترچه سفارشات زنده",
            "تقویم رویدادهای اقتصادی"
          ]
        },
        {
          title: "سرمایه‌گذاری و حساب‌ها",
          items: [
            "سپرده‌گذاری سودآور تتر",
            "سبدهای چند دارایی متعادل",
            "صندوق رشد سهام فناوری",
            "حساب متاتریدر ۵ پرو",
            "حساب آزمایشی دمو",
            "پاداش معرفی ۱۰ درصدی",
            "همگام‌سازی با بایننس"
          ]
        },
        {
          title: "امنیت و پشتیبانی",
          items: [
            "احراز هویت کاربران (KYC)",
            "تایید هویت دومرحله‌ای (2FA)",
            "حفاظت سخت‌افزاری امن",
            "گفتگوی زنده ۲۴ ساعته",
            "پایگاه دانش معاملاتی",
            "ثبت تیکت پشتیبانی",
            "شرایط و ضوابط حقوقی"
          ]
        }
      ];
    } else if (lang === 'ps') {
      return [
        {
          title: "سهمونه او بازارونه",
          items: [
            "د اپل شرکت (AAPL)",
            "د انویدیا شرکت (NVDA)",
            "د مایکروسافټ شرکت (MSFT)",
            "د تسلا شرکت (TSLA)",
            "د آمازون شرکت (AMZN)",
            "د ګوګل شرکت (GOOGL)",
            "د میټا شرکت (META)",
            "له کارمزد پرته سوداګري",
            "د سهمونو کوچنۍ برخي"
          ]
        },
        {
          title: "فاریکس او ډیجیټل اسعار",
          items: [
            "یورو / ډالر (EUR/USD)",
            "پونډ / ډالر (GBP/USD)",
            "ډالر / جاپاني ین (USD/JPY)",
            "د سروزرو انس (XAU/USD)",
            "بټ‌کوین (BTC)",
            "ایتیریم (ETH)",
            "ټیتر (USDT)",
            "خام سپریډ له ۰.۰ پیپ",
            "تر ۱:۵۰۰ پورې لیوریج"
          ]
        },
        {
          title: "سوداګریز پلتفرمونه",
          items: [
            "مسلکي ویب ټرمینل",
            "سمارټ او اتومات روبوټ",
            "د میټا ټریډر ۵ اتصال",
            "پرمختللي کینډل چارټونه",
            "د ټریډینګ ویو شننې",
            "په یوه کلیک فوري اجرا",
            "د معاملو او خطر مدیریت",
            "د فرمایشونو ژوندی کتاب",
            "د اقتصادي پیښو تقویم"
          ]
        },
        {
          title: "پانګونه او حسابونه",
          items: [
            "د ټیتر ګټوره سپما",
            "متوازن ګڼ شتمنیز سبد",
            "د ټکنالوژۍ د ودې فنډ",
            "د میټا ټریډر پرو حساب",
            "ازمایښتي ډیمو حساب",
            "۱۰٪ د معرفت نغدي انعام",
            "له بایننس سره نښلول"
          ]
        },
        {
          title: "امنیت او ملاتړ",
          items: [
            "د هویت تایید (KYC)",
            "دوه پړاويز تایید (2FA)",
            "خوندي هارډویري ساتنه",
            "۲۴ ساعته ژوندی چیټ",
            "د سوداګرۍ مالوماتي مرکز",
            "د ملاتړ ټکټ لیږل",
            "قانوني شرایط او تګلارې"
          ]
        }
      ];
    }

    // Default English
    return [
      {
        title: "Stocks & Equities",
        items: [
          'Apple Inc. (AAPL)',
          'NVIDIA Corp. (NVDA)',
          'Microsoft (MSFT)',
          'Tesla Inc. (TSLA)',
          'Amazon.com (AMZN)',
          'Alphabet (GOOGL)',
          'Meta Platforms (META)',
          'Zero-Commission Trading',
          'Fractional Shares'
        ]
      },
      {
        title: "Forex & Currencies",
        items: [
          'EUR / USD',
          'GBP / USD',
          'USD / JPY',
          'Gold Spot (XAU/USD)',
          'Bitcoin (BTC)',
          'Ethereum (ETH)',
          'Tether (USDT)',
          'Raw 0.0 Pip Spreads',
          '1:500 Leverage'
        ]
      },
      {
        title: "Trading Platforms",
        items: [
          'Pro Web Terminal',
          'AI Neural Auto-Trader',
          'MetaTrader 5 Bridge',
          'Interactive Candlestick Charts',
          'TradingView Analysis',
          'One-Click Rapid Execution',
          'Position & Risk Manager',
          'Real-Time Order Book',
          'Economic News Feed'
        ]
      },
      {
        title: "Earn & Accounts",
        items: [
          'High-Yield Compound Accounts',
          '3-Month, 6-Month & 1-Year Staking (Min 500 USDT)',
          'Strategic Multi-Asset Portfolios',
          'Tech Growth Fund Basket',
          'USDT Staking & Daily Yield',
          'Open Real MT5 Account',
          'Free Demo Account',
          'Binance Sync'
        ]
      },
      {
        title: "Security & Support",
        items: [
          'Identity Verification (KYC)',
          'Two-Factor Authentication (2FA)',
          'Hardware Secure Enclave',
          '24/7 Live Agent Chat',
          'Trading Knowledge Base',
          'Submit Support Ticket',
          'Terms of Service'
        ]
      }
    ];
  };

  const directoryColumns = getDirectoryColumns();

  return (
    <footer className={`w-full text-[11px] leading-relaxed border-t font-sans transition-colors ${
      theme === 'light' 
        ? 'bg-[#f5f5f7] text-[#6e6e73] border-black/10' 
        : 'bg-[#161617] text-[#86868b] border-[#333336]/60'
    }`} dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Apple Carousel Indicator Bar */}
      {showCarouselIndicator && (
        <div className={`w-full py-5 flex items-center justify-center border-b ${
          theme === 'light' ? 'border-black/5' : 'border-[#333336]/40'
        }`}>
          <div className="flex items-center space-x-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
              const isActive = activeSlide === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setActiveSlide(idx)}
                  className={`transition-all duration-300 rounded-full cursor-pointer ${
                    isActive 
                      ? theme === 'light' ? 'w-7 h-2 bg-[#1d1d1f]' : 'w-7 h-2 bg-white' 
                      : theme === 'light' ? 'w-2 h-2 bg-[#d1d1d6] hover:bg-[#86868b]' : 'w-2 h-2 bg-[#424245] hover:bg-[#86868b]'
                  }`}
                  aria-label={`Slide ${idx + 1}`}
                />
              );
            })}
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className={`ml-3 p-1 transition-colors cursor-pointer ${
                theme === 'light' ? 'text-[#86868b] hover:text-[#1d1d1f]' : 'text-[#86868b] hover:text-white'
              }`}
              aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
          </div>
        </div>
      )}

      <div className="max-w-[1060px] mx-auto px-6 py-9 text-left">
        
        {/* Footnotes & Legal Risk Disclaimers */}
        <div className={`space-y-3 pb-8 border-b text-[11px] text-justify ${
          theme === 'light' ? 'text-[#6e6e73] border-black/10' : 'text-[#86868b] border-[#333336]/60'
        }`}>
          <p>{t.footerDisclaimer1}</p>
          <p>{t.footerDisclaimer2}</p>
          <p>{t.footerDisclaimer3}</p>
          <p>{t.footerDisclaimer4}</p>
          <p>{t.footerCompliance}</p>
        </div>

        {/* Multi-Column Directory */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 pt-8 pb-6">
          {directoryColumns.map((col, idx) => (
            <div key={idx} className="space-y-3">
              <h3 className={`font-semibold mb-2 text-xs ${
                theme === 'light' ? 'text-[#1d1d1f]' : 'text-[#f5f5f7]'
              }`}>{col.title}</h3>
              <ul className="space-y-1.5">
                {col.items.map((item, itemIdx) => (
                  <li key={itemIdx}>
                    <button
                      type="button"
                      onClick={() => handleFooterItemClick(item)}
                      className={`transition-colors cursor-pointer text-left ${isRtl ? 'text-right' : 'text-left'} block w-full text-[11px] ${
                        theme === 'light' ? 'text-[#48484a] hover:text-[#0071e3]' : 'text-[#86868b] hover:text-[#f5f5f7]'
                      }`}
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Legal Bar */}
        <div className={`pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-4 text-[11px] ${
          theme === 'light' ? 'border-black/10 text-[#6e6e73]' : 'border-[#333336]/60 text-[#86868b]'
        }`}>
          <div>{t.footerCopyright}</div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => handleOpenLegalModal('privacy')}
              className={`transition-colors cursor-pointer ${theme === 'light' ? 'hover:text-[#0071e3]' : 'hover:text-[#f5f5f7]'}`}
            >
              {t.privacyPolicy}
            </button>
            <span>|</span>
            <button
              type="button"
              onClick={() => handleOpenLegalModal('terms')}
              className={`transition-colors cursor-pointer ${theme === 'light' ? 'hover:text-[#0071e3]' : 'hover:text-[#f5f5f7]'}`}
            >
              {t.termsOfUse}
            </button>
            <span>|</span>
            <button
              type="button"
              onClick={() => handleOpenLegalModal('risk')}
              className={`transition-colors cursor-pointer ${theme === 'light' ? 'hover:text-[#0071e3]' : 'hover:text-[#f5f5f7]'}`}
            >
              {t.riskWarning}
            </button>
            <span>|</span>
            <button
              type="button"
              onClick={() => handleOpenLegalModal('compliance')}
              className={`transition-colors cursor-pointer ${theme === 'light' ? 'hover:text-[#0071e3]' : 'hover:text-[#f5f5f7]'}`}
            >
              {t.legalCompliance}
            </button>
            <span>|</span>
            <button
              type="button"
              onClick={() => handleOpenLegalModal('sitemap')}
              className={`transition-colors cursor-pointer ${theme === 'light' ? 'hover:text-[#0071e3]' : 'hover:text-[#f5f5f7]'}`}
            >
              {t.siteMap}
            </button>
          </div>
        </div>

      </div>

      {/* Tri-Lingual Legal & Compliance Modal */}
      <LegalModal
        isOpen={isLegalModalOpen}
        initialSection={activeLegalSection}
        onClose={() => setIsLegalModalOpen(false)}
        onNavigateTab={(tab, filter, symbol) => {
          if (activeWallet) {
            onNavigateTab?.(tab, filter, symbol);
          } else {
            onOpenCreate?.();
          }
        }}
      />
    </footer>
  );
}
