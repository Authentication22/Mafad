import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, X, ChevronRight,
  ShieldCheck, Globe, Check, Wallet,
  Sun, Moon, LogOut
} from 'lucide-react';
import { useAppLanguage, LANGUAGE_OPTIONS, AppLanguage } from '../utils/translations';
import { useTheme } from '../context/ThemeContext';
import LegalModal, { LegalSectionKey } from './LegalModal';

interface AppleNavProps {
  onNavigateHome?: () => void;
  onOpenDashboard?: () => void;
  onNavigateTab?: (tab: string, filter?: string, symbol?: string, action?: string) => void;
  onOpenCreate?: () => void;
  onOpenImport?: () => void;
  onOpenLegal?: (section: string) => void;
  onMafadBrandClick?: () => void;
  onLogout?: () => void;
  activeWallet?: any;
  activeTab?: string;
}

export default function AppleNav({
  onNavigateHome,
  onOpenDashboard,
  onNavigateTab,
  onOpenCreate,
  onOpenImport,
  onOpenLegal,
  onMafadBrandClick,
  onLogout,
  activeWallet,
  activeTab
}: AppleNavProps) {
  const { lang, changeLanguage, t, isRtl } = useAppLanguage();
  const { theme, toggleTheme } = useTheme();
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
  const [activeLegalSection, setActiveLegalSection] = useState<LegalSectionKey>('terms');
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
        setIsBagOpen(false);
        setIsLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 100% localized Mega-Menu Data for the 3 supported languages
  const getLocalizedMenuData = (currLang: AppLanguage): Record<string, {
    exploreTitle: string;
    exploreItems: string[];
    shopTitle: string;
    shopItems: string[];
    moreTitle: string;
    moreItems: string[];
  }> => {
    if (currLang === 'fa') {
      return {
        Accounts: {
          exploreTitle: 'مدیریت حساب‌ها و موجودی',
          exploreItems: [
            'واریز سرمایه (رمزارز و فیات)',
            'درخواست برداشت لحظه‌ای',
            'صورت‌حساب دارایی واقعی',
            'موجودی آزمایشی دمو',
            'اتصال متاتریدر ۵ (MT5)',
            'گزارش تاریخچه تراکنش‌ها'
          ],
          shopTitle: 'امنیت حساب و صندوق',
          shopItems: [
            'افتتاح حساب معاملاتی جدید',
            'دسترسی به عبارت ۱۲ کلمه‌ای',
            'همگام‌سازی با بایننس و گوگل',
            'ربات اعلان‌های تلگرام'
          ],
          moreTitle: 'نمای کلی مالی',
          moreItems: [
            'ارزش کل سبد دارایی',
            'سرمایه خالص و مارجین آزاد',
            'تراکنش‌های پیشین',
            '۱۰٪ پاداش نقدی معرفی'
          ]
        },
        Trade: {
          exploreTitle: 'ترمینال معاملاتی چند دارایی',
          exploreItems: [
            'نمودار تعاملی زنده',
            'دفترچه سفارشات و اسپرد لحظه‌ای',
            'سفارشات بازار و لیمیت',
            'اجرای سریع با یک کلیک',
            'ابزارهای حد ضرر و سود',
            'میز سفارشات باز و معلق'
          ],
          shopTitle: 'نمادهای معاملاتی',
          shopItems: [
            'سهام شرکت‌های بزرگ فناوری',
            'جفت‌ارزهای اصلی و فرعی فارکس',
            'ارزهای دیجیتال معتبر',
            'فلزات گرانبها (طلا، نقره)',
            'شاخص‌های سهام جهانی'
          ],
          moreTitle: 'موتور اجرای سفارشات',
          moreItems: [
            'پل ارتباطی با تاخیر کم',
            'داده‌های وب‌سوکت زنده',
            'نمودارهای پیشرفته تحلیلی',
            'ماشین‌حساب ریسک و اهرم'
          ]
        },
        Stocks: {
          exploreTitle: 'سهام شرکت‌های بین‌المللی',
          exploreItems: [
            'مشاهده همه نمادهای سهام',
            'شرکت اپل (AAPL)',
            'شرکت انویدیا (NVDA)',
            'شرکت مایکروسافت (MSFT)',
            'شرکت تسلا (TSLA)',
            'شرکت آمازون (AMZN)',
            'شرکت گوگل (GOOGL)',
            'شرکت متا (META)'
          ],
          shopTitle: 'امکانات معامله سهام',
          shopItems: [
            'معاملات سهام با کارمزد صفر',
            'امکان خرید کسری از سهام',
            'دسترسی مستقیم به بازار (DMA)',
            'ساعات معاملاتی گسترش‌یافته',
            'سرمایه‌گذاری مجدد سود نقدی',
            'هدایت نقدینگی در سطح سازمانی'
          ],
          moreTitle: 'تحقیقات و هوش مالی',
          moreItems: [
            'دیدگاه تحلیل‌گران وال‌استریت',
            'تقویم گزارش‌های درآمدی',
            'اسناد و ترازنامه‌های مالی',
            'فیلتر تکنیکال سهام',
            'نمودارهای شمعی تعاملی'
          ]
        },
        Forex: {
          exploreTitle: 'بازار مبادلات ارزی (فارکس)',
          exploreItems: [
            'مشاهده تمامی جفت‌ارزها',
            'یورو / دلار (EUR/USD)',
            'پوند / دلار (GBP/USD)',
            'دلار / ین ژاپن (USD/JPY)',
            'دلار استرالیا / دلار (AUD/USD)',
            'دلار / دلار کانادا (USD/CAD)',
            'دلار / فرانک سوئیس (USD/CHF)',
            'انس طلا و نقره (XAU/USD)'
          ],
          shopTitle: 'اسپرد و اجرای سفارشات',
          shopItems: [
            'اسپرد خام از ۰.۰ پیپ',
            'اهرم مالی تا ۱:۵۰۰',
            'سرعت اجرای زیر یک میلی‌ثانیه',
            'نقدینگی سطح یک بین‌بانکی',
            'معاملات خرد از ۰.۰۱ لات',
            'حساب‌های اسلامی بدون سواپ'
          ],
          moreTitle: 'ابزارها و تحلیل فارکس',
          moreItems: [
            'تقویم اقتصادی لحظه‌ای',
            'نرخ‌های بهره بانک‌های مرکزی',
            'جدول نوسانات ارزی',
            'ماشین‌حساب پیپ و مارجین',
            'تمایل سفارشات دفترچه معاملات'
          ]
        },
        AI_Robot: {
          exploreTitle: 'معاملات الگوریتمی هوشمند',
          exploreItems: [
            'ربات هوشمند دنبال‌کننده روند',
            'موتور اسکالپینگ پرسرعت',
            'استراتژی معاملاتی شبکه‌ای',
            'موتور آربیتراژ آماری',
            'گزارش زنده رویدادهای هسته',
            'دروگر خودکار سود معاملات'
          ],
          shopTitle: 'تنظیمات و کنترل ربات',
          shopItems: [
            'روشن و خاموش کردن معامله‌گر خودکار',
            'تنظیم حجم معاملات (۰.۰۱ تا ۲.۰ لات)',
            'انتخاب دارایی‌های تحت معامله',
            'تنظیم خودکار حد سود و ضرر',
            'پروفایل‌های ریسک کم، متوسط و بالا',
            'بستن اضطراری تمام موقعیت‌ها'
          ],
          moreTitle: 'فناوری و معماری هسته',
          moreItems: [
            'بهینه‌سازی شبکه عصبی',
            'تاخیر پردازش زیر یک میلی‌ثانیه',
            'الگوریتم دسته‌بندی الگوهای بازار',
            'نتایج آزمون‌های گذشته بازار',
            'اجرای بدون وقفه ۲۴/۷'
          ]
        },
        Earn: {
          exploreTitle: 'طرح‌های درآمدزایی و استیکینگ (Earn)',
          exploreItems: [
            'طرح‌های سود روزشمار تتر (Earn)',
            'طرح ۳ ماهه (حداقل ۵۰۰ تتر)',
            'طرح ۶ ماهه (حداقل ۵۰۰ تتر)',
            'طرح ۱ ساله (حداقل ۵۰۰ تتر)',
            'حساب‌های دارای سود مرکب',
            'سپرده‌گذاری تضمینی اصل سرمایه'
          ],
          shopTitle: 'مدیریت درآمد و استیکینگ',
          shopItems: [
            'فعال‌سازی طرح Earn',
            'ماشین‌حساب سود مرکب',
            'تعدیل خودکار سبد دارایی',
            'واریز روزانه سود سرمایه',
            'کنترل و کاهش ریسک نزولی',
            'تضمین چندلایه اصل سرمایه'
          ],
          moreTitle: 'مشاوره و راهبرد Earn',
          moreItems: [
            'سنجش خودکار سطح ریسک‌پذیری',
            'عملکرد بازدهی در دوره‌های قبل',
            'تخصیص دارایی در سطح سازمانی',
            'سرمایه‌گذاری بهینه مالیاتی',
            'پشتیبانی اختصاصی سرمایه‌گذاران'
          ]
        },
        Investments: {
          exploreTitle: 'طرح‌های درآمدزایی و استیکینگ (Earn)',
          exploreItems: [
            'طرح‌های سود روزشمار تتر (Earn)',
            'طرح ۳ ماهه (حداقل ۵۰۰ تتر)',
            'طرح ۶ ماهه (حداقل ۵۰۰ تتر)',
            'طرح ۱ ساله (حداقل ۵۰۰ تتر)',
            'حساب‌های دارای سود مرکب',
            'سپرده‌گذاری تضمینی اصل سرمایه'
          ],
          shopTitle: 'مدیریت درآمد و استیکینگ',
          shopItems: [
            'فعال‌سازی طرح Earn',
            'ماشین‌حساب سود مرکب',
            'تعدیل خودکار سبد دارایی',
            'واریز روزانه سود سرمایه',
            'کنترل و کاهش ریسک نزولی',
            'تضمین چندلایه اصل سرمایه'
          ],
          moreTitle: 'مشاوره و راهبرد Earn',
          moreItems: [
            'سنجش خودکار سطح ریسک‌پذیری',
            'عملکرد بازدهی در دوره‌های قبل',
            'تخصیص دارایی در سطح سازمانی',
            'سرمایه‌گذاری بهینه مالیاتی',
            'پشتیبانی اختصاصی سرمایه‌گذاران'
          ]
        },
        Profile: {
          exploreTitle: 'امنیت و پروفایل کاربری',
          exploreItems: [
            'احراز هویت کاربران (KYC)',
            'تایید مدارک شناسایی و چهره',
            'تایید هویت دومرحله‌ای (2FA)',
            'حفاظت سخت‌افزاری امن',
            'کیف پول رمزنگاری سرد',
            'کد امنیتی ضد فیشینگ'
          ],
          shopTitle: 'ابزارهای محافظتی',
          shopItems: [
            'تکمیل مراحل احراز هویت',
            'فعال‌سازی کد یکبارمصرف گوگل',
            'پشتیبان‌گیری از ۱۲ کلمه بازیابی',
            'استخراج کلید خصوصی رمزنگاری',
            'نظارت و مدیریت نشست‌های فعال',
            'فهرست سفید آدرس‌های برداشت'
          ],
          moreTitle: 'انطباق و استانداردها',
          moreItems: [
            'پروتکل‌های نگهداری امن دارایی',
            'رمزنگاری با دانش صفر',
            'پایش بلادرنگ تهدیدهای امنیتی',
            'انطباق با قوانین ضد پولشویی',
            'گواهی اثبات ذخایر مالی'
          ]
        },
        Support: {
          exploreTitle: 'پشتیبانی مشتریان و راهنما',
          exploreItems: [
            'گفتگوی آنلاین ۲۴ ساعته',
            'پایگاه دانش معاملاتی',
            'راهنمای واریز و برداشت',
            'سوالات متداول احراز هویت',
            'آموزش‌های ویدیویی فارکس و سهام',
            'نکات مهم امنیت حساب'
          ],
          shopTitle: 'راه‌های ارتباطی',
          shopItems: [
            'شروع گفتگوی زنده با کارشناس',
            'خط اختصاصی مدیران حساب VIP',
            'کانال رسمی در تلگرام',
            'وضعیت زنده سرورها و سامانه‌ها',
            'ثبت تیکت پشتیبانی فنی',
            'ارسال پیشنهاد قابلیت جدید'
          ],
          moreTitle: 'اسناد قانونی و شفافیت',
          moreItems: [
            'متن شرایط و ضوابط خدمات',
            'سیاست حفظ حریم خصوصی',
            'بیانیه افشای ریسک بازار',
            'جدول شفاف کارمزدها و هزینه‌ها',
            'برنامه همکاری و معرفت'
          ]
        }
      };
    } else if (currLang === 'ps') {
      return {
        Accounts: {
          exploreTitle: 'د حسابونو او بیلانس مدیریت',
          exploreItems: [
            'د پانګې جمع کول (کریپټو او فیات)',
            'د فوري ایستلو غوښتنه',
            'د اصلي حساب صورتحساب',
            'د ډیمو ازمایښتي بیلانس',
            'د میټا ټریډر ۵ (MT5) نښلول',
            'د تیرو معاملو تاریخچه'
          ],
          shopTitle: 'د حساب امنیت او خزانه',
          shopItems: [
            'نوی سوداګریز حساب پرانیستل',
            'د ۱۲ پټو کلیمو ترلاسه کول',
            'له بایننس او ګوګل سره نښلول',
            'د ټیلیګرام خبرتیاوو روبوټ'
          ],
          moreTitle: 'مالي عمومي کتنه',
          moreItems: [
            'د ټول پورټفولیو ارزښت',
            'خالصه پانګه او ازاد مارجین',
            'پخوانۍ معاملې',
            '۱۰٪ د معرفت نغدي انعام'
          ]
        },
        Trade: {
          exploreTitle: 'د ګڼو شتمنیو سوداګریز ټرمینل',
          exploreItems: [
            'تعاملي سوداګریز چارټ',
            'د ژوندیو فرمایشونو کتاب او سپریډ',
            'فوري مارکیټ او لیمیټ امرونه',
            'په یوه کلیک چټک اجرا',
            'د ګټې او تاوان د ټاکلو وسیلې',
            'خلاص او پاتې امرونه'
          ],
          shopTitle: 'سوداګریز سمبولونه',
          shopItems: [
            'د ټکنالوژۍ نړیوال سهمونه',
            'د فاریکس اصلي او فرعي جوړې',
            'باوري ډیجیټل اسعار',
            'قیمتي فلزات (سره زر، سپین زر)',
            'نړیوال سټاک شاخصونه'
          ],
          moreTitle: 'د فرمایشونو د اجرا انجن',
          moreItems: [
            'فوق‌العاده چټک باوري پل',
            'د ریښتیني وخت ویب ساکټ معلومات',
            'د ټریډینګ ویو پرمختللي چارټونه',
            'د خطر او لیوریج حسابوونکی'
          ]
        },
        Stocks: {
          exploreTitle: 'نړیوال سهمونه او شرکتونه',
          exploreItems: [
            'د ټولو سهمونو لیدل',
            'د اپل شرکت (AAPL)',
            'د انویدیا شرکت (NVDA)',
            'د مایکروسافټ شرکت (MSFT)',
            'د تسلا شرکت (TSLA)',
            'د آمازون شرکت (AMZN)',
            'د ګوګل شرکت (GOOGL)',
            'د میټا شرکت (META)'
          ],
          shopTitle: 'د سهمونو ځانګړتیاوې',
          shopItems: [
            'پرته له اضافي فیس تجارت',
            'د برخو په توګه د سهمونو اخیستل',
            'مستقیم بازار ته لاسرسی (DMA)',
            'د پراخو ساعتونو معامله',
            'د نغدو ګټو بیا پانګونه',
            'لوړه بین المللي نقدینګي'
          ],
          moreTitle: 'څیړنه او تحلیل',
          moreItems: [
            'د وال سټریټ د کارپوهانو لیدلوری',
            'د شرکتونو د عاید تقویم',
            'مالي اسناد او بیلانسباڼې',
            'تخنیکي سکرینر',
            'تعاملي کینډل چارټونه'
          ]
        },
        Forex: {
          exploreTitle: 'د بهرنیو اسعارو بازار (فاریکس)',
          exploreItems: [
            'د فاریکس ټولو جوړو لیدل',
            'یورو / ډالر (EUR/USD)',
            'پونډ / ډالر (GBP/USD)',
            'ډالر / جاپاني ین (USD/JPY)',
            'آسترالیا ډالر / ډالر (AUD/USD)',
            'ډالر / کاناډا ډالر (USD/CAD)',
            'ډالر / سویس فرانک (USD/CHF)',
            'د سروزرو او سپینو زرو انس'
          ],
          shopTitle: 'سپریډ او د امرونو اجرا',
          shopItems: [
            'خام سپریډ له ۰.۰ پیپ څخه',
            'تر ۱:۵۰۰ پورې لیوریج',
            'د یوه ملی ثانیې په موده کې اجرا',
            'بین‌بانکي لومړۍ درجې نقدینګي',
            'له ۰.۰۱ لاټ څخه کوچنۍ معاملې',
            'له سود پرته اسلامي حسابونه'
          ],
          moreTitle: 'د فاریکس تحلیل او اوزار',
          moreItems: [
            'ژوندی اقتصادي تقویم',
            'د مرکزي بانکونو سود نرخونه',
            'د اسعارو د بدلون جدول',
            'د پیپ او مارجین حسابوونکی',
            'د مارکیټ تمایل'
          ]
        },
        AI_Robot: {
          exploreTitle: 'سمارټ او اتومات روبوټ',
          exploreItems: [
            'د مارکیټ څارونکی روبوټ',
            'چټک اسکالپینګ انجن',
            'ګریډ سوداګریزه تګلاره',
            'احصائیوي اربیتراژ انجن',
            'د سیسټم د رویدادونو لاګ',
            'د ګټې اتومات راټولوونکی'
          ],
          shopTitle: 'د روبوټ تنظیمات',
          shopItems: [
            'د اتومات روبوټ چالان او بندول',
            'د حجم ټاکل (۰.۰۱ تر ۲.۰ لاټ)',
            'د معاملو لپاره د شتمنیو ټاکل',
            'اتومات ګټه او تاوان ټاکل',
            'د خطر کچې (ټیټه، منځنۍ، لوړه)',
            'د ټولو پوزیشنونو فوري تړل'
          ],
          moreTitle: 'تکنالوژي او ماشین',
          moreItems: [
            'د ماشین د ځیرکتیا ماډلونه',
            'تر ۱ ملی ثانیې لږ ځنډ',
            'د بازار نمونو پیژندونکی الګوریتم',
            'د تیرو معاملو پایلې',
            '۲۴/۷ بې ځنډه فعالیت'
          ]
        },
        Earn: {
          exploreTitle: 'د ګټې وټې ستراتیژیک پلانونه (Earn)',
          exploreItems: [
            'د ټیتر ورځنۍ ګټې پلانونه (Earn)',
            '۳ میاشتنی پلان (لږترلږه ۵۰۰ ټیتر)',
            '۶ میاشتنی پلان (لږترلږه ۵۰۰ ټیتر)',
            '۱ کلن پلان (لږترلږه ۵۰۰ ټیتر)',
            'مرکبه سود لرونکي حسابونه',
            'د اصلي پانګې سل سلنه تضمین'
          ],
          shopTitle: 'د شتمنۍ او Earn مدیریت',
          shopItems: [
            'د Earn حساب پرانیستل',
            'د مرکب سود حسابوونکی',
            'د پانګې اتومات توازن',
            'حساب ته د ګټې هره ورځ ورزیاتول',
            'د خطرونو پر وړاندې کلکه ساتنه',
            'د اصلي پانګې تضمین'
          ],
          moreTitle: 'مشوره او د Earn تګلاره',
          moreItems: [
            'د خطر زغم اتومات ارزونه',
            'د تیرو میاشتو عاید',
            'سازماني شتمني تخصیص',
            'له مالیاتو پاکه پانګونه',
            'ځانګړی ملاتړ'
          ]
        },
        Investments: {
          exploreTitle: 'د ګټې وټې ستراتیژیک پلانونه (Earn)',
          exploreItems: [
            'د ټیتر ورځنۍ ګټې پلانونه (Earn)',
            '۳ میاشتنی پلان (لږترلږه ۵۰۰ ټیتر)',
            '۶ میاشتنی پلان (لږترلږه ۵۰۰ ټیتر)',
            '۱ کلن پلان (لږترلږه ۵۰۰ ټیتر)',
            'مرکبه سود لرونکي حسابونه',
            'د اصلي پانګې سل سلنه تضمین'
          ],
          shopTitle: 'د شتمنۍ او Earn مدیریت',
          shopItems: [
            'د Earn حساب پرانیستل',
            'د مرکب سود حسابوونکی',
            'د پانګې اتومات توازن',
            'حساب ته د ګټې هره ورځ ورزیاتول',
            'د خطرونو پر وړاندې کلکه ساتنه',
            'د اصلي پانګې تضمین'
          ],
          moreTitle: 'مشوره او د Earn تګلاره',
          moreItems: [
            'د خطر زغم اتومات ارزونه',
            'د تیرو میاشتو عاید',
            'سازماني شتمني تخصیص',
            'له مالیاتو پاکه پانګونه',
            'ځانګړی ملاتړ'
          ]
        },
        Profile: {
          exploreTitle: 'امنیت او کارن حساب',
          exploreItems: [
            'د هویت تایید (KYC)',
            'د تذکرې، پاسپورټ او مخ سکن',
            'دوه پړاويز تایید (2FA)',
            'خوندي هارډویري ساتنه',
            'سړه ډیجیټل بټوه',
            'د فشینګ ضد کوډ'
          ],
          shopTitle: 'د ساتنې وسیلې',
          shopItems: [
            'د هویت تاییدول',
            'د ګوګل اوتنتیکاتور فعالول',
            'د ۱۲ پټو کلیمو بیک اپ اخیستل',
            'د خصوصي کیلي استخراج',
            'د فعالو ناستو څارنه',
            'د ایستلو ادرسونو سپین لست'
          ],
          moreTitle: 'مقررات او خوندیتوب',
          moreItems: [
            'لومړۍ درجې خوندي ساتنه',
            'د معلوماتو لوړ امنیت',
            'د سایبري ګواښونو ژوندی پام',
            'د پ پیسو مینځلو ضد اصول',
            'د ذخیرو د شتون ثبوت'
          ]
        },
        Support: {
          exploreTitle: 'د پیرودونکو ملاتړ او مرسته',
          exploreItems: [
            '۲۴ ساعته ژوندی چیټ',
            'د سوداګرۍ مالوماتي مرکز',
            'د پیسو جمع کولو او ایستلو لارښود',
            'د حساب تایید په هکله پوښتنې',
            'ویډیویي ښوونیز درسونه',
            'د امنیت اړین ټکي'
          ],
          shopTitle: 'اړیکه نیول',
          shopItems: [
            'له کارپوه سره ژوندی چیټ',
            'د VIP حسابونو ځانګړې کرښه',
            'په ټیلیګرام کې رسمي چینل',
            'د سرورونو د کار وضعیت',
            'د ملاتړ ټکټ لیږل',
            'د نوې بڼې وړاندیز'
          ],
          moreTitle: 'قانوني اسناد او روڼتیا',
          moreItems: [
            'د خدماتو شرایط او مقررات',
            'د محرمیت تګلاره',
            'د خطرونو بیانیه',
            'د فیسونو روښانه لست',
            'د ملګرتیا او بلنې پروګرام'
          ]
        }
      };
    }

    // Default English
    return {
      Accounts: {
        exploreTitle: 'Accounts & Balance Management',
        exploreItems: [
          'Deposit Funds (Crypto & Fiat)',
          'Instant Withdrawal Request',
          'Real Account Statement',
          'Demo Practice Balance',
          'MetaTrader 5 (MT5) Bridge',
          'Transaction History Log'
        ],
        shopTitle: 'Account Security & Cashier',
        shopItems: [
          'Open New Trading Vault',
          'Access 12-Word Seed Phrase',
          'Binance & Google Sync',
          'Telegram Notifications Bot'
        ],
        moreTitle: 'Financial Overview',
        moreItems: [
          'Total Portfolio Value',
          'Net Equity & Free Margin',
          'Historical Transactions',
          'Referral Cash Bonus 10%'
        ]
      },
      Trade: {
        exploreTitle: 'Multi-Asset Trading Terminal',
        exploreItems: [
          'Interactive Trading Chart',
          'Live Order Book & Spread',
          'Instant Market & Limit Orders',
          'One-Click Fast Execution',
          'Stop-Loss & Take-Profit Tools',
          'Open & Pending Positions Desk'
        ],
        shopTitle: 'Market Instruments',
        shopItems: [
          'Global Tech Stocks & Equities',
          'Forex Major & Minor Pairs',
          'Digital Currencies (Crypto)',
          'Precious Metals (Gold, Silver)',
          'World Indices (US30, NAS100)'
        ],
        moreTitle: 'Execution Engine',
        moreItems: [
          'Ultra-Low Latency Bridge',
          'Real-Time WebSocket Feeds',
          'TradingView Pro Charting',
          'Risk & Leverage Calculator'
        ]
      },
      Stocks: {
        exploreTitle: 'Explore Stocks & Equities',
        exploreItems: [
          'Explore All Stocks',
          'Apple Inc. (AAPL)',
          'NVIDIA Corp. (NVDA)',
          'Microsoft Corp. (MSFT)',
          'Tesla Inc. (TSLA)',
          'Amazon.com (AMZN)',
          'Alphabet Google (GOOGL)',
          'Meta Platforms (META)'
        ],
        shopTitle: 'Stock Features & Execution',
        shopItems: [
          'Zero-Commission Stock Orders',
          'Fractional Shares Investing',
          'Direct Market Access (DMA)',
          'Extended Hours Trading',
          'Dividend Reinvestment (DRIP)',
          'Institutional Liquidity Routing'
        ],
        moreTitle: 'Research & Intelligence',
        moreItems: [
          'Wall Street Analyst Consensus',
          'Real-Time Earnings Calendar',
          'SEC Filings & Balance Sheets',
          'Technical Stock Screener',
          'Interactive Candlestick Charts'
        ]
      },
      Forex: {
        exploreTitle: 'Explore Foreign Exchange',
        exploreItems: [
          'Explore All Currency Pairs',
          'EUR / USD (Euro)',
          'GBP / USD (British Pound)',
          'USD / JPY (Japanese Yen)',
          'AUD / USD (Australian Dollar)',
          'USD / CAD (Canadian Dollar)',
          'USD / CHF (Swiss Franc)',
          'Gold & Silver Spot (XAU & XAG)'
        ],
        shopTitle: 'Trading Execution & Spreads',
        shopItems: [
          'Raw Spreads from 0.0 Pips',
          '1:500 Flexible Margin Leverage',
          'Sub-Millisecond Execution Speed',
          'Deep Interbank Tier-1 Liquidity',
          'Micro & Standard Lots (0.01 Lot)',
          'Swap-Free Islamic Accounts'
        ],
        moreTitle: 'Forex Tools & Analysis',
        moreItems: [
          'Live Global Economic Calendar',
          'Central Bank Interest Rates',
          'Currency Volatility Matrix',
          'Pip & Margin Calculator',
          'Live Order Book Sentiment'
        ]
      },
      AI_Robot: {
        exploreTitle: 'Neural Automated Trading',
        exploreItems: [
          'Neural Trend-Following Agent',
          'Sub-Second Scalping Engine',
          'Multi-Market Grid Strategy',
          'Statistical Arbitrage Engine',
          'Live Core Log Kernel',
          'Automated Profit Harvester'
        ],
        shopTitle: 'Bot Controls & Config',
        shopItems: [
          'Power ON / OFF Autonomous Trader',
          'Adjust Lot Sizing (0.01 - 2.0 Lots)',
          'Select Target Tradable Assets',
          'Auto Take-Profit & Stop-Loss',
          'Risk Profiles (Low, Med, High)',
          'Emergency Manual Close Override'
        ],
        moreTitle: 'Technology & Engine',
        moreItems: [
          'Hardware Neural Optimization',
          'Sub-Millisecond Engine Latency',
          'Algorithmic Pattern Classifier',
          'Backtested Market Performance',
          '24/7 Automated Execution'
        ]
      },
      Earn: {
        exploreTitle: 'Strategic Earn & Staking',
        exploreItems: [
          'Explore Earn Plans',
          '3-Month Staking (Min 500 USDT)',
          '6-Month Staking (Min 500 USDT)',
          '12-Month Staking (Min 500 USDT)',
          'High-Yield Compound Accounts',
          'Passive Daily Yield Staking'
        ],
        shopTitle: 'Wealth & Staking Management',
        shopItems: [
          'Activate Earn Deposit',
          'Compound Interest Calculator',
          'Automated Portfolio Rebalancing',
          'Daily Capital Yield Crediting',
          'Downside Risk Governance',
          'Tiered Capital Protection'
        ],
        moreTitle: 'Advisory & Strategy',
        moreItems: [
          'Automated Risk Profiler',
          'Historical Yield Performance',
          'Institutional Asset Allocation',
          'Tax-Optimized Investing',
          'Private Wealth Concierge'
        ]
      },
      Investments: {
        exploreTitle: 'Strategic Earn & Staking',
        exploreItems: [
          'Explore Earn Plans',
          '3-Month Staking (Min 500 USDT)',
          '6-Month Staking (Min 500 USDT)',
          '12-Month Staking (Min 500 USDT)',
          'High-Yield Compound Accounts',
          'Passive Daily Yield Staking'
        ],
        shopTitle: 'Wealth & Staking Management',
        shopItems: [
          'Activate Earn Deposit',
          'Compound Interest Calculator',
          'Automated Portfolio Rebalancing',
          'Daily Capital Yield Crediting',
          'Downside Risk Governance',
          'Tiered Capital Protection'
        ],
        moreTitle: 'Advisory & Strategy',
        moreItems: [
          'Automated Risk Profiler',
          'Historical Yield Performance',
          'Institutional Asset Allocation',
          'Tax-Optimized Investing',
          'Private Wealth Concierge'
        ]
      },
      Profile: {
        exploreTitle: 'Institutional Security & Profile',
        exploreItems: [
          'Identity Verification (KYC)',
          'Government ID & Selfie Biometrics',
          'Google Authenticator (2FA)',
          'Hardware Secure Enclave',
          'End-to-End Encrypted Cold Vault',
          'Anti-Phishing Security Code'
        ],
        shopTitle: 'Protection Tools',
        shopItems: [
          'Complete Identity Verification',
          'Enable Two-Factor Authentication',
          'Backup 12-Word Secret Recovery',
          'Export Cryptographic Private Key',
          'Active Session Monitor & Revoke',
          'Withdrawal Address Whitelist'
        ],
        moreTitle: 'Compliance & Safety',
        moreItems: [
          'Tier-1 Asset Custody Protocols',
          'Zero-Knowledge Data Storage',
          'Real-Time Threat Monitoring',
          'Regulatory AML Compliance',
          'Proof of Solvency & Reserves'
        ]
      },
      Support: {
        exploreTitle: 'Client Support & Help Desk',
        exploreItems: [
          '24/7 Live Agent Chat',
          'Trading Knowledge Base',
          'Deposit & Withdrawal Guide',
          'Account Verification FAQ',
          'Trading Tutorials & Academy',
          'Security Best Practices'
        ],
        shopTitle: 'Get in Touch',
        shopItems: [
          'Start Live Support Chat',
          'VIP Account Manager Hotline',
          'Telegram Official Channel',
          'System Status & Platform Uptime',
          'Submit Support Inquiry Ticket',
          'Submit Feature Feedback'
        ],
        moreTitle: 'Legal & Transparency',
        moreItems: [
          'Terms of Service Agreement',
          'Privacy Policy & Data Security',
          'Risk Disclosure Statement',
          'Transparent Fee Schedule',
          'Partner & Referral Program'
        ]
      }
    };
  };

  const menuData = getLocalizedMenuData(lang);

  const navLinks = [
    'Accounts',
    'Trade',
    'Stocks',
    'Forex',
    'AI_Robot',
    'Earn',
    'Profile',
    'Support'
  ];

  const getNavLabel = (link: string) => {
    switch (link) {
      case 'Accounts': return t.accounts || (lang === 'ps' ? 'بټوه' : lang === 'fa' ? 'کیف پول' : 'Wallet');
      case 'Trade': return t.trade;
      case 'Stocks': return t.stocks;
      case 'Forex': return t.forex;
      case 'AI_Robot': return t.robot;
      case 'Earn': return t.investments || (lang === 'ps' ? 'ګټه' : lang === 'fa' ? 'سرمایه‌گذاری' : 'Earn');
      case 'Investments': return t.investments || (lang === 'ps' ? 'ګټه' : lang === 'fa' ? 'سرمایه‌گذاری' : 'Earn');
      case 'Profile': return t.profile;
      case 'Support': return t.support;
      default: return link;
    }
  };

  // Real-time balance and Total Portfolio Value calculation
  const positionsPnl = activeWallet?.positions?.reduce((sum: number, p: any) => sum + (p.pnl || 0), 0) || 0;
  
  // Calculate direct balance from blockchain tokens if activeWallet.balance is 0 or token balances exist
  const tokenBalancesSum = activeWallet?.balances 
    ? Object.entries(activeWallet.balances as Record<string, number>).reduce((sum, [sym, amt]) => {
        if (!amt || amt <= 0) return sum;
        if (sym === 'USDT' || sym === 'USDC') return sum + amt;
        let p = 1.0;
        if (sym === 'BNB') p = 767.92;
        else if (sym === 'BTC') p = 83196;
        else if (sym === 'ETH') p = 2564.66;
        else if (sym === 'SOL') p = 116.31;
        else if (sym === 'TRX') p = 0.142;
        else if (sym === 'XRP') p = 1.45;
        else if (sym === 'ADA') p = 0.682;
        else if (sym === 'DOGE') p = 0.2245;
        return sum + (amt * p);
      }, 0)
    : 0;

  const currentBalance = tokenBalancesSum > 0 
    ? parseFloat(tokenBalancesSum.toFixed(2)) 
    : (typeof activeWallet?.balance === 'number' && activeWallet.balance > 0
        ? activeWallet.balance 
        : (typeof activeWallet?.totalBalance === 'number' ? activeWallet.totalBalance : 0));
  const totalPortfolioValue = currentBalance + positionsPnl;

  const handleNavClick = (link: string) => {
    setActiveMenu(null);
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setIsBagOpen(false);

    if (!activeWallet) {
      // User requested: When on the first page, clicking any tab should NOT create an account!
      // Direct them to the explicit Create/Sign-In flow instead of auto-creating.
      onOpenCreate?.();
      return;
    }

    switch (link) {
      case 'Accounts':
        onNavigateTab ? onNavigateTab('accounts') : onOpenDashboard?.();
        break;
      case 'Trade':
        onNavigateTab ? onNavigateTab('trade', 'all') : onOpenDashboard?.();
        break;
      case 'Stocks':
        onNavigateTab ? onNavigateTab('trade', 'stocks') : onOpenDashboard?.();
        break;
      case 'Forex':
        onNavigateTab ? onNavigateTab('trade', 'forex') : onOpenDashboard?.();
        break;
      case 'Earn':
      case 'Investments':
        onNavigateTab ? onNavigateTab('performance') : onOpenDashboard?.();
        break;
      case 'AI_Robot':
        onNavigateTab ? onNavigateTab('robot') : onOpenDashboard?.();
        break;
      case 'Profile':
        onNavigateTab ? onNavigateTab('profile') : onOpenDashboard?.();
        break;
      case 'Support':
        onNavigateTab ? onNavigateTab('support') : onOpenDashboard?.();
        break;
      default:
        onOpenDashboard?.();
    }
  };

  const handleBrandClick = () => {
    setActiveMenu(null);
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setIsBagOpen(false);

    if (onMafadBrandClick) {
      onMafadBrandClick();
    }

    if (onNavigateHome) {
      onNavigateHome();
      return;
    }

    if (activeWallet) {
      if (onNavigateTab) {
        onNavigateTab('accounts');
      } else if (onOpenDashboard) {
        onOpenDashboard();
      }
    }
  };

  const handleItemAction = (item: string) => {
    setActiveMenu(null);
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setIsBagOpen(false);
    const upper = item.toUpperCase();

    // 1. Legal triggers
    if (upper.includes('TERMS') || upper.includes('شرایط') || upper.includes('ضوابط') || upper.includes('مقررات')) {
      setActiveLegalSection('terms');
      setIsLegalModalOpen(true);
      if (onOpenLegal) onOpenLegal('terms');
      return;
    }
    if (upper.includes('PRIVACY') || upper.includes('حریم') || upper.includes('محرمیت')) {
      setActiveLegalSection('privacy');
      setIsLegalModalOpen(true);
      if (onOpenLegal) onOpenLegal('privacy');
      return;
    }
    if (upper.includes('RISK') || upper.includes('ریسک') || upper.includes('خطر')) {
      setActiveLegalSection('risk');
      setIsLegalModalOpen(true);
      if (onOpenLegal) onOpenLegal('risk');
      return;
    }
    if (upper.includes('COMPLIANCE') || upper.includes('انطباق')) {
      setActiveLegalSection('compliance');
      setIsLegalModalOpen(true);
      if (onOpenLegal) onOpenLegal('compliance');
      return;
    }
    if (upper.includes('SITEMAP') || upper.includes('نقشه') || upper.includes('لارښود')) {
      setActiveLegalSection('sitemap');
      setIsLegalModalOpen(true);
      if (onOpenLegal) onOpenLegal('sitemap');
      return;
    }

    // 2. Explicit create or import
    if (upper.includes('CREATE') || upper.includes('OPEN NEW') || upper.includes('ایجاد') || upper.includes('افتتاح') || upper.includes('جوړول')) {
      onOpenCreate?.();
      return;
    }
    if (upper.includes('IMPORT') || upper.includes('12-WORD') || upper.includes('بازیابی') || upper.includes('کلمه') || upper.includes('کلیمو')) {
      if (!activeWallet) {
        onOpenImport?.();
        return;
      }
    }

    // 3. Guest check: if not activeWallet, prompt account creation
    if (!activeWallet) {
      onOpenCreate?.();
      return;
    }

    // 4. Specific Stocks
    if (upper.includes('AAPL') || upper.includes('اپل')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'AAPL') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('NVDA') || upper.includes('انویدیا')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'NVDA') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('MSFT') || upper.includes('مایکروسافت')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'MSFT') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('TSLA') || upper.includes('تسلا')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'TSLA') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('AMZN') || upper.includes('آمازون')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'AMZN') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('GOOGL') || upper.includes('گوگل')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'GOOGL') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('META') || upper.includes('متا')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks', 'META') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('سهم') || upper.includes('STOCK') || upper.includes('کسری') || upper.includes('WALL STREET') || upper.includes('EARNINGS') || upper.includes('DMA') || upper.includes('SCREENER')) {
      onNavigateTab ? onNavigateTab('trade', 'stocks') : onOpenDashboard?.();
      return;
    }

    // 5. Forex & Commodities & Cryptos
    if (upper.includes('EUR/USD') || upper.includes('یورو')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'EUR/USD') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('GBP/USD') || upper.includes('پوند')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'GBP/USD') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('USD/JPY') || upper.includes('ین')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'USD/JPY') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('AUD/USD') || upper.includes('استرالیا')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'AUD/USD') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('USD/CAD') || upper.includes('کانادا')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'USD/CAD') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('USD/CHF') || upper.includes('فرانک')) {
      onNavigateTab ? onNavigateTab('trade', 'forex', 'USD/CHF') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('XAU') || upper.includes('GOLD') || upper.includes('طلا') || upper.includes('سرو زرو')) {
      onNavigateTab ? onNavigateTab('trade', 'commodities', 'XAU/USD') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('XAG') || upper.includes('SILVER') || upper.includes('نقره')) {
      onNavigateTab ? onNavigateTab('trade', 'commodities', 'XAG/USD') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('BTC') || upper.includes('بیت‌کوین') || upper.includes('بټ‌کوین')) {
      onNavigateTab ? onNavigateTab('trade', 'crypto', 'BTC') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('ETH') || upper.includes('اتریوم') || upper.includes('ایتیریم')) {
      onNavigateTab ? onNavigateTab('trade', 'crypto', 'ETH') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('USDT') || upper.includes('تتر') || upper.includes('ټیتر')) {
      onNavigateTab ? onNavigateTab('accounts') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('FOREX') || upper.includes('فارکس') || upper.includes('فاریکس') || upper.includes('جفت‌ارز') || upper.includes('اسپرد') || upper.includes('اهرم') || upper.includes('تقویم اقتصادی')) {
      onNavigateTab ? onNavigateTab('trade', 'forex') : onOpenDashboard?.();
      return;
    }

    // 6. AI Robot
    if (upper.includes('ROBOT') || upper.includes('ربات') || upper.includes('روبوټ') || upper.includes('اسکالپینگ') || upper.includes('SCALPING') || upper.includes('GRID') || upper.includes('عصبی') || upper.includes('الگوریتم') || upper.includes('NEURAL')) {
      onNavigateTab ? onNavigateTab('robot') : onOpenDashboard?.();
      return;
    }

    // 7. Earn & Staking
    if (upper.includes('EARN') || upper.includes('سرمایه‌گذاری') || upper.includes('STAKING') || upper.includes('INVESTMENT') || upper.includes('پانګون') || upper.includes('سود مرکب') || upper.includes('COMPOUND') || upper.includes('صندوق رشد') || upper.includes('ثروت') || upper.includes('تخصیص دارایی')) {
      onNavigateTab ? onNavigateTab('performance') : onOpenDashboard?.();
      return;
    }

    // 8. Accounts & Cashier
    if (upper.includes('DEPOSIT') || upper.includes('واریز') || upper.includes('اچول')) {
      onNavigateTab ? onNavigateTab('accounts', undefined, undefined, 'deposit') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('WITHDRAW') || upper.includes('برداشت') || upper.includes('ایستل')) {
      onNavigateTab ? onNavigateTab('accounts', undefined, undefined, 'withdraw') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('REFERRAL') || upper.includes('معرفی') || upper.includes('بلنې') || upper.includes('پاداش')) {
      onNavigateTab ? onNavigateTab('accounts', undefined, undefined, 'referral') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('MT5') || upper.includes('متاتریدر') || upper.includes('میټا') || upper.includes('حساب') || upper.includes('دمو') || upper.includes('DEMO') || upper.includes('صورت‌حساب') || upper.includes('تراکنش')) {
      onNavigateTab ? onNavigateTab('accounts') : onOpenDashboard?.();
      return;
    }

    // 9. Profile & Security
    if (upper.includes('KYC') || upper.includes('احراز هویت') || upper.includes('د هویت تایید') || upper.includes('مدارک') || upper.includes('چهره')) {
      onNavigateTab ? onNavigateTab('profile', undefined, undefined, 'kyc') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('12-WORD') || upper.includes('۱۲ کلمه') || upper.includes('پټو کلیمو') || upper.includes('SEED')) {
      onNavigateTab ? onNavigateTab('profile', undefined, undefined, 'mnemonic') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('PRIVATE KEY') || upper.includes('کلید خصوصی') || upper.includes('خصوصي کیلي')) {
      onNavigateTab ? onNavigateTab('profile', undefined, undefined, 'private-key') : onOpenDashboard?.();
      return;
    }
    if (upper.includes('2FA') || upper.includes('دومرحله‌ای') || upper.includes('امنیت') || upper.includes('نشست') || upper.includes('فهرست سفید') || upper.includes('پروفایل') || upper.includes('PROFILE')) {
      onNavigateTab ? onNavigateTab('profile') : onOpenDashboard?.();
      return;
    }

    // 10. Support
    if (upper.includes('SUPPORT') || upper.includes('پشتیبانی') || upper.includes('ملاتړ') || upper.includes('CHAT') || upper.includes('گفتگو') || upper.includes('چیټ') || upper.includes('تیکت') || upper.includes('TICKET') || upper.includes('دانش') || upper.includes('KNOWLEDGE') || upper.includes('آموزش')) {
      onNavigateTab ? onNavigateTab('support') : onOpenDashboard?.();
      return;
    }

    // Default
    onNavigateTab ? onNavigateTab('trade', 'all') : onOpenDashboard?.();
  };

  // Quick filtered results for search
  const searchResults = searchQuery.trim() 
    ? Object.entries(menuData).flatMap(([cat, data]) => 
        data.exploreItems
          .filter(item => item.toLowerCase().includes(searchQuery.toLowerCase()))
          .map(item => ({ category: cat, title: item }))
      )
    : [];

  return (
    <header 
      ref={navRef} 
      onMouseLeave={() => setActiveMenu(null)}
      className={`sticky top-0 z-50 w-full select-none transition-colors border-b shadow-none ${
        theme === 'light' ? 'bg-white text-[#1d1d1f] border-[#e5e5ea]' : 'bg-black/85 text-[#f5f5f7] border-white/10'
      }`} 
      dir={isRtl ? "rtl" : "ltr"}
    >
      {/* Main Apple-Style Top Navigation Bar */}
      <div className={`relative w-full h-11 backdrop-blur-md transition-colors border-0 shadow-none ${
        theme === 'light' 
          ? 'bg-white text-[#1d1d1f]' 
          : 'bg-black/80 text-[#d2d2d7]'
      }`}>
        <div className={`max-w-[1060px] mx-auto h-full px-4 flex items-center justify-between text-xs ${
          theme === 'light' ? 'text-[#1d1d1f]' : 'text-[#d2d2d7]'
        }`}>

          {/* Left Brand / Home Logo */}
          <div className="flex items-center shrink-0 min-w-[70px]">
            <button
              onClick={handleBrandClick}
              className={`flex items-center gap-1.5 font-bold tracking-wider text-xs md:text-sm cursor-pointer transition-opacity hover:opacity-80 outline-none focus:outline-none select-none ${
                theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'
              }`}
              title="MAFAD Home"
            >
              MAFAD
            </button>
          </div>

          {/* Centered Desktop Nav Items */}
          <nav className="hidden md:flex items-center justify-center flex-1 mx-2 lg:mx-4 space-x-1 lg:space-x-1.5" id="main-desktop-unified-nav">
            {navLinks.map((link) => {
              const isMenuOpen = activeMenu === link;
              return (
                <button
                  key={link}
                  type="button"
                  onMouseEnter={() => {
                    if (menuData[link]) setActiveMenu(link);
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setActiveMenu(null);
                    handleNavClick(link);
                  }}
                  className={`transition-colors py-1.5 px-3 rounded-full text-[12px] font-normal cursor-pointer outline-none focus:outline-none select-none ${
                    isMenuOpen 
                      ? theme === 'light'
                        ? 'text-[#0071e3] bg-black/5 font-medium'
                        : 'text-[#2997ff] bg-white/10 font-medium'
                      : theme === 'light'
                        ? 'text-[#424245] hover:text-[#1d1d1f] hover:bg-black/5'
                        : 'text-[#d2d2d7] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {getNavLabel(link)}
                </button>
              );
            })}
          </nav>

          {/* Right Action Icons: Language Selector, Theme, Search, Portfolio */}
          <div className="flex items-center space-x-2 sm:space-x-2.5 ms-auto md:ms-0 shrink-0">
            {/* Website Language Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setIsLangOpen(!isLangOpen);
                  setActiveMenu(null);
                  setIsBagOpen(false);
                  setIsSearchOpen(false);
                }}
                className={`transition-colors cursor-pointer p-1 flex items-center justify-center ${
                  theme === 'light' ? 'text-[#424245] hover:text-black' : 'text-[#d2d2d7] hover:text-white'
                }`}
                title={t.languageSelect}
                aria-label="Change Language"
              >
                <Globe className="w-3.5 h-3.5" />
              </button>

              {/* Language Dropdown Menu */}
              {isLangOpen && (
                <div 
                  className={`absolute ${isRtl ? 'left-0' : 'right-0'} top-8 w-44 rounded-2xl p-2 shadow-2xl z-50 animate-fade-in border ${
                    theme === 'light' 
                      ? 'bg-white border-black/10 text-[#1d1d1f]' 
                      : 'bg-[#1c1c1e] border-[#424245] text-white'
                  }`}
                >
                  <div className="px-2 py-1 text-[10px] uppercase font-semibold text-[#86868b] tracking-wider">
                    {t.languageSelect}
                  </div>
                  <div className="space-y-1">
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        onClick={() => {
                          changeLanguage(opt.code);
                          setIsLangOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                          lang === opt.code
                            ? 'bg-[#2997ff] text-white'
                            : theme === 'light'
                              ? 'text-[#1d1d1f] hover:bg-black/5'
                              : 'text-[#d2d2d7] hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{opt.flag}</span>
                          <span>{opt.nativeName}</span>
                          <span className={`text-[10px] ${lang === opt.code ? 'text-white/80' : 'text-[#86868b]'}`}>({opt.label})</span>
                        </div>
                        {lang === opt.code && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Theme Switcher */}
            <button
              onClick={toggleTheme}
              className={`hidden md:flex items-center justify-center p-1 rounded-full transition-colors cursor-pointer ${
                theme === 'light' ? 'text-[#424245] hover:text-black' : 'text-[#d2d2d7] hover:text-white'
              }`}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
              )}
            </button>

            {/* Search Button */}
            <button
              onClick={() => {
                setIsSearchOpen(!isSearchOpen);
                setActiveMenu(null);
                setIsBagOpen(false);
                setIsLangOpen(false);
              }}
              className={`transition-colors cursor-pointer p-1 ${
                theme === 'light' ? 'text-[#424245] hover:text-black' : 'text-[#d2d2d7] hover:text-white'
              }`}
              aria-label="Search"
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            {/* Portfolio / Wallet Button in Apple Bag Style */}
            <div className="relative">
              <button
                onClick={() => {
                  setIsBagOpen(!isBagOpen);
                  setActiveMenu(null);
                  setIsSearchOpen(false);
                }}
                className={`transition-colors relative cursor-pointer p-1 flex items-center gap-1.5 ${
                  theme === 'light' ? 'text-[#424245] hover:text-black' : 'text-[#d2d2d7] hover:text-white'
                }`}
                aria-label={t.yourPortfolio}
              >
                <Wallet className="w-3.5 h-3.5" />
                {activeWallet && (
                  <span className="absolute top-0 right-0 w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                )}
              </button>

              {/* Portfolio / Wallet Dropdown */}
              {isBagOpen && (
                <div className={`absolute ${isRtl ? 'left-0' : 'right-0'} top-8 w-80 rounded-2xl p-5 shadow-2xl z-50 text-left animate-fade-in border ${
                  theme === 'light' 
                    ? 'bg-white border-black/10 text-[#1d1d1f]' 
                    : 'bg-[#1c1c1e] border-[#424245] text-white'
                }`}>
                  {activeWallet ? (
                    <div>
                      <div className={`flex items-center justify-between pb-3 border-b ${theme === 'light' ? 'border-slate-200' : 'border-[#333336]'}`}>
                        <div className="flex items-center gap-1.5">
                          <Wallet className="w-3.5 h-3.5 text-[#2997ff]" />
                          <span className={`text-xs font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.activePortfolio}</span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-emerald-400">
                          ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      
                      <div className="py-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className={`text-[11px] uppercase tracking-wider font-medium ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>{t.totalPortfolio}</div>
                          {positionsPnl !== 0 && (
                            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${positionsPnl >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                              {positionsPnl >= 0 ? '+' : ''}${positionsPnl.toFixed(2)} P&L
                            </span>
                          )}
                        </div>
                        <div className={`text-2xl font-semibold tracking-tight font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                          ${totalPortfolioValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className={`flex items-center justify-between text-[11px] pt-1.5 border-t font-mono ${theme === 'light' ? 'border-slate-200 text-slate-600' : 'border-white/5 text-slate-400'}`}>
                          <span>{t.availableCash}</span>
                          <span className={`font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                            ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className={`text-[10.5px] font-mono flex items-center justify-between pt-0.5 ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                          <span>{lang === 'en' ? 'Account No:' : lang === 'ps' ? 'د حساب شمېره:' : 'شماره حساب:'}</span>
                          <span className="text-[#2997ff] font-medium">{(activeWallet.realAccountNo && activeWallet.realAccountNo !== '172136479' && activeWallet.realAccountNo !== '330796066' && activeWallet.realAccountNo !== '484022065') ? activeWallet.realAccountNo : '335491047'}</span>
                        </div>
                      </div>

                      <div className={`space-y-2 pt-2 border-t ${theme === 'light' ? 'border-slate-200' : 'border-[#333336]'}`}>
                        <button
                          onClick={() => {
                            setIsBagOpen(false);
                            onNavigateTab ? onNavigateTab('accounts') : onOpenDashboard?.();
                          }}
                          className={`w-full py-2 px-3 text-xs font-medium rounded-full transition-all text-center cursor-pointer border ${
                            theme === 'light' 
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' 
                              : 'bg-[#2a2a2c] hover:bg-[#343437] text-slate-200 border-white/5'
                          }`}
                        >
                          {t.depositWithdrawal}
                        </button>

                        {onLogout && (
                          <button
                            onClick={() => {
                              setIsBagOpen(false);
                              onLogout();
                            }}
                            className={`w-full py-2 px-3 text-xs font-medium rounded-full transition-all text-center cursor-pointer border flex items-center justify-center gap-1.5 ${
                              theme === 'light' 
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200' 
                                : 'bg-red-500/10 hover:bg-red-500/20 text-[#ff6b6b] border-red-500/20'
                            }`}
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>{t.logout}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2 pb-2">
                        <Wallet className="w-4 h-4 text-[#2997ff]" />
                        <h4 className={`text-sm font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.yourPortfolio}</h4>
                      </div>
                      <p className={`text-xs mb-4 leading-relaxed ${theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'}`}>
                        {t.navGuestDesc}
                      </p>
                      <div className="space-y-2">
                        <button
                          onClick={() => {
                            setIsBagOpen(false);
                            onOpenCreate?.();
                          }}
                          className="w-full py-2 px-3 bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium rounded-full transition-all text-center cursor-pointer shadow-sm flex items-center justify-center gap-1"
                        >
                          <span>{t.getStarted}</span>
                          <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                        </button>
                        <button
                          onClick={() => {
                            setIsBagOpen(false);
                            onOpenImport?.();
                          }}
                          className={`w-full py-2 px-3 text-xs font-medium rounded-full transition-all text-center cursor-pointer border ${
                            theme === 'light' 
                              ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200' 
                              : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/5'
                          }`}
                        >
                          {t.importVault}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Hamburger Menu Toggle */}
            <div className="md:hidden">
              <button
                onClick={() => {
                  setIsMobileMenuOpen(!isMobileMenuOpen);
                  setActiveMenu(null);
                  setIsBagOpen(false);
                  setIsSearchOpen(false);
                }}
                className={`p-1 cursor-pointer flex items-center justify-center w-5 h-5 ${
                  theme === 'light' ? 'text-[#1d1d1f]' : 'text-[#d2d2d7] hover:text-white'
                }`}
                aria-label="Toggle Navigation"
              >
                <div className="w-4 h-3 flex flex-col justify-between py-0.5">
                  <span className={`block h-[1.5px] w-4 transition-all duration-300 origin-center ${
                    theme === 'light' ? 'bg-[#1d1d1f]' : 'bg-[#d2d2d7]'
                  } ${isMobileMenuOpen ? 'rotate-45 translate-y-[3.5px]' : ''}`}></span>
                  <span className={`block h-[1.5px] w-4 transition-all duration-300 origin-center ${
                    theme === 'light' ? 'bg-[#1d1d1f]' : 'bg-[#d2d2d7]'
                  } ${isMobileMenuOpen ? '-rotate-45 -translate-y-[3.5px]' : ''}`}></span>
                </div>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Mega-Menu Dropdown */}
      {activeMenu && menuData[activeMenu] && (
        <div 
          onMouseLeave={() => setActiveMenu(null)}
          className={`absolute top-11 left-0 w-full border-b shadow-2xl transition-all duration-300 z-40 animate-fade-in ${
            theme === 'light' 
              ? 'bg-white/98 border-black/10 text-[#1d1d1f]' 
              : 'bg-[#161617] border-[#333336] text-white'
          }`}
        >
          <div className="max-w-[1060px] mx-auto px-8 py-10">
            <div className="grid grid-cols-12 gap-8">
              
              {/* Column 1: Explore */}
              <div className="col-span-5">
                <h3 className={`text-xs font-medium mb-4 tracking-wider uppercase font-sans ${
                  theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                }`}>
                  {menuData[activeMenu].exploreTitle}
                </h3>
                <div className="space-y-2">
                  {menuData[activeMenu].exploreItems.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleItemAction(item)}
                      className={`block w-full text-xl md:text-2xl font-semibold leading-tight tracking-tight cursor-pointer transition-colors ${
                        theme === 'light' 
                          ? 'text-[#1d1d1f] hover:text-[#0071e3]' 
                          : 'text-white hover:text-[#2997ff]'
                      } ${isRtl ? 'text-right' : 'text-left'}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* Column 2: Trading Actions / Features */}
              <div className="col-span-3">
                <h3 className={`text-xs font-medium mb-4 tracking-wider uppercase font-sans ${
                  theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                }`}>
                  {menuData[activeMenu].shopTitle}
                </h3>
                <ul className="space-y-2.5">
                  {menuData[activeMenu].shopItems.map((item, idx) => (
                    <li key={idx}>
                      <button
                        onClick={() => handleItemAction(item)}
                        className={`text-xs transition-colors cursor-pointer block w-full ${
                          theme === 'light' 
                            ? 'text-[#424245] hover:text-[#0071e3]' 
                            : 'text-[#d2d2d7] hover:text-white'
                        } ${isRtl ? 'text-right' : 'text-left'}`}
                      >
                        {item}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 3: Intelligence, Tools & Security */}
              <div className="col-span-4">
                <h3 className={`text-xs font-medium mb-4 tracking-wider uppercase font-sans ${
                  theme === 'light' ? 'text-[#6e6e73]' : 'text-[#86868b]'
                }`}>
                  {menuData[activeMenu].moreTitle}
                </h3>
                <ul className="space-y-2.5">
                  {menuData[activeMenu].moreItems.map((item, idx) => (
                    <li key={idx}>
                      <button
                        onClick={() => handleItemAction(item)}
                        className={`text-xs transition-colors cursor-pointer block w-full ${
                          theme === 'light' 
                            ? 'text-[#424245] hover:text-[#0071e3]' 
                            : 'text-[#d2d2d7] hover:text-white'
                        } ${isRtl ? 'text-right' : 'text-left'}`}
                      >
                        {item}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Backdrop */}
      {activeMenu && (
        <div 
          onClick={() => setActiveMenu(null)}
          className="fixed inset-0 top-[44px] bg-black/60 backdrop-blur-sm z-30 transition-opacity" 
        />
      )}

      {/* Search Bar Overlay */}
      {isSearchOpen && (
        <div className={`absolute top-11 left-0 w-full border-b p-6 shadow-2xl z-40 animate-fade-in ${
          theme === 'light' ? 'bg-white border-black/10 text-[#1d1d1f]' : 'bg-[#161617] border-[#333336] text-white'
        }`}>
          <div className="max-w-[700px] mx-auto flex items-center gap-3">
            <Search className="w-5 h-5 text-[#86868b] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className={`w-full bg-transparent text-base md:text-lg outline-none ${
                theme === 'light' ? 'text-[#1d1d1f] placeholder-slate-400' : 'text-white placeholder-[#86868b]'
              }`}
              autoFocus
            />
            <button
              onClick={() => {
                setIsSearchOpen(false);
                setSearchQuery('');
              }}
              className="text-xs text-[#86868b] hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search results */}
          {searchResults.length > 0 && (
            <div className={`max-w-[700px] mx-auto mt-4 pt-4 border-t max-h-60 overflow-y-auto space-y-1 ${
              theme === 'light' ? 'border-slate-200' : 'border-[#333336]/60'
            }`}>
              {searchResults.slice(0, 8).map((res, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setIsSearchOpen(false);
                    handleItemAction(res.title);
                  }}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-xs transition cursor-pointer ${
                    theme === 'light' ? 'hover:bg-slate-100 text-[#1d1d1f]' : 'hover:bg-white/5 text-white'
                  }`}
                >
                  <span className="font-medium">{res.title}</span>
                  <span className="text-[10px] text-[#86868b] uppercase tracking-wider">{res.category}</span>
                </button>
              ))}
            </div>
          )}

          {/* Quick links */}
          {!searchQuery && (
            <div className={`max-w-[700px] mx-auto mt-4 pt-4 border-t text-xs flex flex-wrap gap-4 ${
              theme === 'light' ? 'border-slate-200 text-[#6e6e73]' : 'border-[#333336]/60 text-[#86868b]'
            }`}>
              <span className={`font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.quickLinks}</span>
              <button onClick={() => { setIsSearchOpen(false); onOpenCreate?.(); }} className="hover:text-[#2997ff] cursor-pointer">{t.getStarted}</button>
              <button onClick={() => { setIsSearchOpen(false); onOpenImport?.(); }} className="hover:text-[#2997ff] cursor-pointer">{t.importVault}</button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className={`md:hidden fixed inset-0 top-11 z-50 p-6 overflow-y-auto animate-fade-in ${
          theme === 'light' ? 'bg-white text-[#1d1d1f]' : 'bg-[#161617] text-[#f5f5f7]'
        }`}>
          
          {/* Language Switcher Row */}
          <div className={`p-3 border rounded-2xl mb-3 flex items-center justify-between ${
            theme === 'light' ? 'bg-white border-black/10' : 'bg-white/[0.06] border-white/10'
          }`}>
            <span className="text-xs text-[#86868b] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#2997ff]" />
              {t.languageSelect}
            </span>
            <div className={`flex items-center gap-1 p-1 rounded-xl border ${
              theme === 'light' ? 'bg-slate-100 border-black/10' : 'bg-black/40 border-white/10'
            }`}>
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  onClick={() => changeLanguage(opt.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    lang === opt.code ? 'bg-[#2997ff] text-white shadow-sm' : 'text-[#86868b] hover:text-white'
                  }`}
                >
                  {opt.nativeName}
                </button>
              ))}
            </div>
          </div>

          {/* Day / Night Theme Switcher Row */}
          <div className={`p-3 border rounded-2xl mb-4 flex items-center justify-between ${
            theme === 'light' ? 'bg-white border-black/10' : 'bg-white/[0.06] border-white/10'
          }`}>
            <span className="text-xs text-[#86868b] flex items-center gap-1.5">
              {theme === 'dark' ? <Moon className="w-3.5 h-3.5 text-indigo-400" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              {t.themeToggle}
            </span>
            <button
              onClick={toggleTheme}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                theme === 'light' ? 'bg-slate-100 border-black/10 text-slate-800' : 'bg-black/40 border-white/10 text-white'
              }`}
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t.lightMode}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{t.darkMode}</span>
                </>
              )}
            </button>
          </div>

          {/* Mobile Portfolio Showcase */}
          {activeWallet && (
            <div className={`border rounded-2xl p-4 mb-4 space-y-1 ${
              theme === 'light' ? 'bg-white border-black/10 text-[#1d1d1f]' : 'bg-white/[0.06] border-white/10 text-white'
            }`}>
              <div className="text-[11px] text-[#86868b] uppercase tracking-wider font-medium flex items-center justify-between">
                <span>{t.totalPortfolio}</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-sans font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {t.live}
                </span>
              </div>
              <div className={`text-2xl font-semibold tracking-tight font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                ${totalPortfolioValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className={`text-[11px] font-mono flex items-center justify-between pt-1 border-t ${
                theme === 'light' ? 'border-slate-200 text-slate-600' : 'border-white/5 text-slate-400'
              }`}>
                <span>{t.balance}:</span>
                <span className={theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}>${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          )}

          <div className={`space-y-4 text-lg font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
            {navLinks.map((link) => (
              <div key={link} className={`border-b pb-3 ${theme === 'light' ? 'border-black/10' : 'border-[#333336]'}`}>
                <button
                  onClick={() => handleNavClick(link)}
                  className="w-full flex justify-between items-center cursor-pointer group"
                >
                  <span className="group-hover:text-[#2997ff] transition-colors">{getNavLabel(link)}</span>
                  <ChevronRight className="w-4 h-4 text-[#86868b] group-hover:text-[#2997ff] transition-colors" />
                </button>
              </div>
            ))}
            
            {/* Mobile Action CTAs - Only if user is NOT logged in */}
            {!activeWallet ? (
              <div className="pt-4 space-y-3">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenImport?.();
                  }}
                  className={`w-full py-3 text-sm font-medium rounded-full transition-all text-center cursor-pointer border ${
                    theme === 'light' 
                      ? 'bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-300' 
                      : 'bg-white/10 hover:bg-white/15 text-slate-200 border-white/10'
                  }`}
                >
                  {t.accessExistingWallet}
                </button>
              </div>
            ) : (
              <div className="pt-4 space-y-2">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onNavigateTab ? onNavigateTab('accounts') : onOpenDashboard?.();
                  }}
                  className="w-full py-3 bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium rounded-full transition-all text-center cursor-pointer shadow-sm flex items-center justify-between px-5 gap-2"
                >
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4" />
                    <span>{t.activePortfolio}</span>
                  </div>
                  <span className="font-mono font-bold text-sm">
                    ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </button>
              </div>
            )}

            <div className={`pt-6 border-t text-xs space-y-2 ${
              theme === 'light' ? 'border-black/10 text-[#6e6e73]' : 'border-[#333336]/60 text-[#86868b]'
            }`}>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t.securityEnclave}</span>
              </div>
              <p className={`text-[11px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-500'}`}>
                {t.regulatedLiquidity}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tri-Lingual Legal Modal */}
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
    </header>
  );
}
