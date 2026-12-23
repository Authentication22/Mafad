import React, { useState, useEffect } from 'react';
import { X, Shield, FileText, AlertTriangle, Scale, MapPin, CheckCircle2 } from 'lucide-react';
import { useAppLanguage } from '../utils/translations';
import { useTheme } from '../context/ThemeContext';

export type LegalSectionKey = 'terms' | 'privacy' | 'risk' | 'compliance' | 'sitemap';

interface LegalModalProps {
  isOpen: boolean;
  initialSection?: LegalSectionKey;
  onClose: () => void;
  onNavigateTab?: (tab: string, filter?: string, symbol?: string) => void;
}

export default function LegalModal({
  isOpen,
  initialSection = 'terms',
  onClose,
  onNavigateTab
}: LegalModalProps) {
  const { lang, isRtl } = useAppLanguage();
  const { theme } = useTheme();
  const [activeSection, setActiveSection] = useState<LegalSectionKey>(initialSection);

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
  }, [initialSection, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getSectionTitle = (key: LegalSectionKey) => {
    if (lang === 'fa') {
      switch (key) {
        case 'terms': return 'شرایط استفاده از خدمات';
        case 'privacy': return 'سیاست حریم خصوصی و امنیت';
        case 'risk': return 'بیانیه افشای ریسک بازارهای مالی';
        case 'compliance': return 'انطباق قانونی و مقررات';
        case 'sitemap': return 'راهنما و نقشه پلتفرم';
      }
    } else if (lang === 'ps') {
      switch (key) {
        case 'terms': return 'د خدماتو شرایط او مقررات';
        case 'privacy': return 'د محرمیت او مالوماتو تګلاره';
        case 'risk': return 'د مالي بازارونو د خطرونو بیانیه';
        case 'compliance': return 'قانوني انطباق او اصول';
        case 'sitemap': return 'د پلتفرم لارښود او نقشه';
      }
    }
    switch (key) {
      case 'terms': return 'Terms of Service';
      case 'privacy': return 'Privacy Policy & Data Security';
      case 'risk': return 'Risk Disclosure Statement';
      case 'compliance': return 'Regulatory Compliance';
      case 'sitemap': return 'Platform Sitemap & Navigation';
    }
  };

  const tabs: { key: LegalSectionKey; label: string; icon: React.ElementType }[] = [
    { key: 'terms', label: getSectionTitle('terms'), icon: FileText },
    { key: 'privacy', label: getSectionTitle('privacy'), icon: Shield },
    { key: 'risk', label: getSectionTitle('risk'), icon: AlertTriangle },
    { key: 'compliance', label: getSectionTitle('compliance'), icon: Scale },
    { key: 'sitemap', label: getSectionTitle('sitemap'), icon: MapPin }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-md animate-fade-in" dir={isRtl ? 'rtl' : 'ltr'}>
      <div 
        className={`relative w-full max-w-3xl max-h-[88vh] rounded-3xl border flex flex-col overflow-hidden transition-all duration-200 ${
          theme === 'light'
            ? 'bg-white border-slate-200 text-[#1d1d1f]'
            : 'bg-[#1c1c1e] border-white/10 text-[#f5f5f7]'
        }`}
        style={{ boxShadow: 'none' }}
      >
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          theme === 'light' ? 'border-slate-100 bg-slate-50/70' : 'border-white/10 bg-[#161617]/70'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center font-bold text-xs">
              M
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold tracking-tight">
                {getSectionTitle(activeSection)}
              </h2>
              <p className={`text-[11px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                MAFAD Global Financial Architecture · 2026
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-full transition-colors cursor-pointer ${
              theme === 'light' ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-400 hover:bg-white/10'
            }`}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Horizontal Navigation Pills */}
        <div className={`px-4 sm:px-6 py-2.5 border-b overflow-x-auto flex items-center gap-1.5 shrink-0 ${
          theme === 'light' ? 'border-slate-100 bg-white' : 'border-white/5 bg-[#1c1c1e]'
        }`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveSection(tab.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border ${
                  isActive
                    ? 'bg-[#0071e3] text-white border-[#0071e3]'
                    : theme === 'light'
                      ? 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/80 border-transparent'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 border-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs sm:text-[13px] leading-relaxed flex-1">
          {activeSection === 'terms' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-blue-50/50 border-blue-100' : 'bg-blue-950/20 border-blue-900/40'}`}>
                <h3 className="font-semibold text-sm mb-1 text-[#0071e3]">
                  {lang === 'fa' ? '۱. شرایط و توافقنامه عمومی کاربری' : lang === 'ps' ? '۱. د کارونې عمومي شرایط' : '1. General Terms & Operating Agreement'}
                </h3>
                <p className={theme === 'light' ? 'text-slate-600' : 'text-slate-300'}>
                  {lang === 'fa'
                    ? 'با ایجاد حساب یا استفاده از خدمات ترمینال تجاری MAFAD، کاربر موافقت خود را با کلیه مفاد این قرارداد اعلام می‌دارد. این پلتفرم دسترسی مستقیم به بازارهای سهام جهانی، فارکس، رمزارزها و پروتکل‌های معاملاتی خودکار را فراهم می‌سازد.'
                    : lang === 'ps'
                    ? 'د MAFAD سوداګریز ترمینال کې د حساب په خلاصولو سره، کارن له ټولو شرایطو سره خپله موافقه څرګندوي. دا پلتفرم نړیوالو سهمونو، فاریکس، ډیجیټل اسعارو او سمارټ روبوټ ته مستقیم لاسرسی برابروي.'
                    : 'By creating an account or accessing the MAFAD terminal, the user enters into a binding operational agreement granting direct connectivity to equities, foreign exchange, digital assets, and algorithmic execution engines.'}
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-500">
                  {lang === 'fa' ? 'اصول کلیدی خدمات:' : lang === 'ps' ? 'د خدماتو اساسي اصول:' : 'Core Operating Principles:'}
                </h4>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'fa'
                        ? 'شفافیت کامل در اجرای سفارشات: اسپردها، کارمزدها و نرخ‌های اجرای سفارشات بازار و لیمیت بدون تاخیر مصنوعی و بر پایه نقدینگی بین‌بانکی صورت می‌پذیرد.'
                        : lang === 'ps'
                        ? 'د فرمایشونو بشپړ روڼتیا: سپریډونه، کارمزدونه او د مارکیټ نرخونه له مصنوعي ځنډ پرته او د نړیوالو بانکونو د نقدینګۍ له مخې اجرا کیږي.'
                        : 'Transparent Execution: Spreads, execution velocities, and order routing strictly follow tier-1 interbank and prime liquidity pools without artificial slippage.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'fa'
                        ? 'حاکمیت کامل کاربر بر کلیدهای خصوصی: رمزنگاری امن در مرورگر با استاندارد BIP-39 تضمین می‌کند که دارایی‌ها منحصراً تحت کنترل دارنده ۱۲ کلمه بازیابی قرار دارند.'
                        : lang === 'ps'
                        ? 'د شخصي کیلي بشپړ کنټرول: د ۱۲ پټو کلیمو له لارې ټولې شتمنۍ په خپلواکه توګه د کارن په کنټرول کې پاتې کیږي.'
                        : 'Self-Custody Sovereignty: BIP-39 mnemonic architecture guarantees that assets and cryptographic credentials remain solely under the user’s mathematical authority.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'fa'
                        ? 'انطباق با قوانین ضد پولشویی (AML) و شناخت مشتری (KYC) در کلیه تراکنش‌های واریز و برداشت با مبالغ بالا.'
                        : lang === 'ps'
                        ? 'د پیسو د مینځلو ضد (AML) اصولو او د هویت تصدیق (KYC) پلي کول په ټولو مهمو حسابونو کې.'
                        : 'Anti-Money Laundering (AML) and Counter-Terrorist Financing procedures apply to cross-border fiat and high-volume blockchain transfers.'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeSection === 'privacy' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-emerald-50/50 border-emerald-100' : 'bg-emerald-950/20 border-emerald-900/40'}`}>
                <h3 className="font-semibold text-sm mb-1 text-emerald-600 dark:text-emerald-400">
                  {lang === 'fa' ? 'سیاست حفظ حریم خصوصی و امنیت اطلاعات' : lang === 'ps' ? 'د کارن د محرمیت تګلاره' : 'Privacy & Zero-Knowledge Architecture'}
                </h3>
                <p className={theme === 'light' ? 'text-slate-600' : 'text-slate-300'}>
                  {lang === 'fa'
                    ? 'ما به حفاظت حداکثری از داده‌های شخصی شما پایبندیم. اطلاعات هویتی و اسناد احراز هویت با استفاده از رمزنگاری سرتاسری AES-256 ذخیره شده و هرگز به اشخاص ثالث فروخته یا ارائه نمی‌شود.'
                    : lang === 'ps'
                    ? 'مو د خپلو کارنانو د معلوماتو بشپړ خوندیتوب ته ژمن یو. ټول هویتی اسناد او تاریخچې د AES-256 کوډ کولو له مخې ساتل کیږي او هیڅ کله دریم اړخ ته نه ورکول کیږي.'
                    : 'MAFAD operates on strict zero-knowledge principles where feasible. Identity verification records are encrypted with AES-256 and never shared with unauthorized third parties.'}
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-500">
                  {lang === 'fa' ? 'استانداردهای حفاظت داده:' : lang === 'ps' ? 'د مالوماتو د ساتنې معیارونه:' : 'Data Protection Standards:'}
                </h4>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'fa'
                        ? 'کلیدهای خصوصی و عبارت‌های ۱۲ کلمه‌ای بازیابی هرگز روی سرورهای مرکزی ارسال یا ذخیره نمی‌شوند.'
                        : lang === 'ps'
                        ? '۱۲ پټې کلیمې او خصوصي کیلي هیڅکله په مرکزي سرورونو کې نه ثبت کیږي.'
                        : 'Private keys and mnemonic seed phrases remain entirely client-side and never touch cloud storage unencrypted.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'fa'
                        ? 'رمزنگاری کامل ترافیک وب‌سوکت و وب با پروتکل TLS 1.3 برای تضمین سرعت و امنیت فوق‌العاده.'
                        : lang === 'ps'
                        ? 'د TLS 1.3 پروتوکول له لارې د ټولو ویب‌سوکټ او مالي فرمایشونو بشپړ کوډ کول.'
                        : 'End-to-end TLS 1.3 protocol encryption for all WebSocket market streams and financial order routing.'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeSection === 'risk' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-amber-50/50 border-amber-100' : 'bg-amber-950/20 border-amber-900/40'}`}>
                <h3 className="font-semibold text-sm mb-1 text-amber-600 dark:text-amber-400">
                  {lang === 'fa' ? 'بیانیه جامع افشای ریسک‌های معاملاتی' : lang === 'ps' ? 'د سوداګریزو خطرونو رسمي خبرداری' : 'Comprehensive Risk Disclosure Statement'}
                </h3>
                <p className={theme === 'light' ? 'text-slate-600' : 'text-slate-300'}>
                  {lang === 'fa'
                    ? 'معامله در بازارهای مالی، از جمله سهام، جفت‌ارزهای فارکس، قراردادهای مابه‌التفاوت و ارزهای دیجیتال، شامل سطح بالایی از ریسک است و ممکن است برای همه سرمایه‌گذاران مناسب نباشد. اهرم معاملاتی (اهرم ۱:۲۰۰ یا ۱:۵۰۰) می‌تواند هم سود و هم زیان را به شدت چندبرابر کند.'
                    : lang === 'ps'
                    ? 'په سهمونو، فاریکس او ډیجیټل اسعارو کې معامله کول د لوړ مالي خطر سره مل دي او ښایي ټولو پانګوالو ته مناسبه نه وي. د لیوریج (۱:۲۰۰ یا ۱:۵۰۰) کارول ګټه او تاوان دواړه څو برابره کولی شي.'
                    : 'Trading foreign exchange, tech equities, indices, and cryptocurrencies carries significant financial risk. Leverage can work against you as well as for you, potentially causing the loss of some or all of your deposited capital.'}
                </p>
              </div>

              <div className="space-y-2 text-slate-600 dark:text-slate-400">
                <p>
                  {lang === 'fa'
                    ? 'قبل از تصمیم‌گیری برای معامله، باید اهداف سرمایه‌گذاری، سطح تجربه و میزان تمایل به ریسک خود را به دقت ارزیابی نمایید. عملکرد گذشته ربات هوشمند یا سودهای تاریخی معاملات، هیچ‌گونه تضمینی برای نتایج آتی نمی‌باشد.'
                    : lang === 'ps'
                    ? 'د سوداګرۍ پیل کولو دمخه، خپله تجربه او د خطر اخیستلو توان وسنجوئ. د روبوټ مخکینۍ ګټې د راتلونکې لپاره سل په سلو کې تضمین نه شمیرل کیږي.'
                    : 'You should carefully consider your investment objectives, level of experience, and risk appetite before participating in active trading. Past algorithmic or manual performance does not guarantee future results.'}
                </p>
              </div>
            </div>
          )}

          {activeSection === 'compliance' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-indigo-50/50 border-indigo-100' : 'bg-indigo-950/20 border-indigo-900/40'}`}>
                <h3 className="font-semibold text-sm mb-1 text-indigo-600 dark:text-indigo-400">
                  {lang === 'fa' ? 'انطباق قانونی و استانداردهای نظارتی' : lang === 'ps' ? 'د مقرراتو او نړیوالو قوانینو انطباق' : 'Regulatory Architecture & Standards'}
                </h3>
                <p className={theme === 'light' ? 'text-slate-600' : 'text-slate-300'}>
                  {lang === 'fa'
                    ? 'پلتفرم MAFAD با همکاری شرکای معتبر نقدینگی بین‌بانکی سطح یک و رعایت دقیق ضوابط تفکیک حساب‌های مشتریان (Segregated Accounts) فعالیت می‌کند. وجوه کاربران در بانک‌های معتبر و امن به صورت جداگانه از سرمایه جاری شرکت نگهداری می‌شود.'
                    : lang === 'ps'
                    ? 'MAFAD پلتفرم د لومړۍ درجې نړیوالو بانکونو سره په همکارۍ د کارنانو جلا حسابونه (Segregated Accounts) ساتي. د مراجعینو ټولې شتمنۍ د شرکت له بودیجې جلا دي.'
                    : 'MAFAD operates in alignment with leading Tier-1 institutional prime brokers. Client funds are maintained in segregated custody accounts completely isolated from platform operational reserves.'}
                </p>
              </div>
            </div>
          )}

          {activeSection === 'sitemap' && (
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">
                {lang === 'fa' ? 'نقشه جامع بخش‌ها و ابزارهای پلتفرم' : lang === 'ps' ? 'د پلتفرم د برخو او وسایلو نقشه' : 'Platform Directory & Quick Navigation'}
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div 
                  onClick={() => { onClose(); onNavigateTab?.('accounts'); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    theme === 'light' ? 'bg-slate-50 hover:bg-slate-100 border-slate-200' : 'bg-white/5 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <div className="font-semibold text-xs text-[#0071e3] mb-1">
                    {lang === 'fa' ? 'مدیریت حساب و موجودی (Accounts)' : lang === 'ps' ? 'د حساب او بټوې مدیریت' : 'Accounts & Cashier'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'واریز، برداشت، اتصال به متاتریدر ۵، تاریخچه تراکنش‌ها و پاداش معرفی' : lang === 'ps' ? 'پیسې اچول، ایستل، میټا ټریډر ۵ او د معرفت انعام' : 'Deposits, withdrawals, MT5 bridge, transactions log, referral bonus'}
                  </div>
                </div>

                <div 
                  onClick={() => { onClose(); onNavigateTab?.('trade', 'stocks'); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    theme === 'light' ? 'bg-slate-50 hover:bg-slate-100 border-slate-200' : 'bg-white/5 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <div className="font-semibold text-xs text-[#0071e3] mb-1">
                    {lang === 'fa' ? 'معاملات سهام (Stocks)' : lang === 'ps' ? 'د سهمونو سوداګري' : 'Equities & Stocks'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'اپل (AAPL)، انویدیا (NVDA)، تسلا (TSLA)، مایکروسافت، آمازون با کارمزد صفر' : lang === 'ps' ? 'اپل، انویدیا، تسلا، مایکروسافټ او نور نړیوال شرکتونه' : 'AAPL, NVDA, TSLA, MSFT, AMZN, GOOGL zero-commission execution'}
                  </div>
                </div>

                <div 
                  onClick={() => { onClose(); onNavigateTab?.('trade', 'forex'); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    theme === 'light' ? 'bg-slate-50 hover:bg-slate-100 border-slate-200' : 'bg-white/5 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <div className="font-semibold text-xs text-[#0071e3] mb-1">
                    {lang === 'fa' ? 'مبادلات فارکس و طلا (Forex & Metals)' : lang === 'ps' ? 'فاریکس او د سروزرو سوداګري' : 'Forex & Spot Metals'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'یورو، پوند، ین ژاپن، انس طلا (XAU/USD) و نقره با اسپرد خام' : lang === 'ps' ? 'یورو، پونډ، ین، طلا او سپین زر له ۰.۰ پیپ سپریډ سره' : 'EUR/USD, GBP/USD, USD/JPY, Gold (XAU/USD) with raw 0.0 pip spreads'}
                  </div>
                </div>

                <div 
                  onClick={() => { onClose(); onNavigateTab?.('robot'); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    theme === 'light' ? 'bg-slate-50 hover:bg-slate-100 border-slate-200' : 'bg-white/5 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <div className="font-semibold text-xs text-[#0071e3] mb-1">
                    {lang === 'fa' ? 'ربات معامله‌گر هوشمند (AI Robot)' : lang === 'ps' ? 'سمارټ روبوټ' : 'Autonomous AI Trader'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'معاملات الگوریتمی خودکار ۲۴/۷، اسکالپینگ و مدیریت ریسک هوشمند' : lang === 'ps' ? '۲۴/۷ اتومات الګوریتمیک تجارت د خطر دقیق کنټرول سره' : '24/7 autonomous scalping, neural pattern recognition & automated exit'}
                  </div>
                </div>

                <div 
                  onClick={() => { onClose(); onNavigateTab?.('performance'); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    theme === 'light' ? 'bg-slate-50 hover:bg-slate-100 border-slate-200' : 'bg-white/5 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <div className="font-semibold text-xs text-[#0071e3] mb-1">
                    {lang === 'fa' ? 'طرح‌های سود و استیکینگ (Earn)' : lang === 'ps' ? 'د Earn او ګټې پلانونه' : 'High-Yield Earn & Staking'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'سپرده‌گذاری سودآور تتر، سود مرکب روزشمار و تضمین ۱۰۰٪ اصل سرمایه' : lang === 'ps' ? 'د ټیتر ګټوره سپما، ورځنۍ اتومات ګټه او د اصل تضمین' : 'USDT fixed term staking up to 32% APY with daily compounding payouts'}
                  </div>
                </div>

                <div 
                  onClick={() => { onClose(); onNavigateTab?.('support'); }}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    theme === 'light' ? 'bg-slate-50 hover:bg-slate-100 border-slate-200' : 'bg-white/5 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <div className="font-semibold text-xs text-[#0071e3] mb-1">
                    {lang === 'fa' ? 'پشتیبانی و گفتگوی زنده (Support)' : lang === 'ps' ? '۲۴ ساعته ملاتړ او چیټ' : '24/7 Client Support'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'fa' ? 'پاسخگویی آنلاین کارشناسان ارشد، پایگاه دانش و ارسال تیکت' : lang === 'ps' ? 'ژوندی چیټ، لارښوونې او د ملاتړ ټکټونه' : 'Live chat assistance, knowledge base and rapid inquiry resolution'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className={`px-6 py-3 border-t flex items-center justify-between shrink-0 text-[11px] ${
          theme === 'light' ? 'border-slate-100 bg-slate-50/50 text-slate-500' : 'border-white/10 bg-[#161617]/50 text-slate-400'
        }`}>
          <span>MAFAD Institutional Governance · ISO 27001 & SOC 2 Compliant</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs transition-colors cursor-pointer"
          >
            {lang === 'fa' ? 'متوجه شدم' : lang === 'ps' ? 'پوه شوم' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
