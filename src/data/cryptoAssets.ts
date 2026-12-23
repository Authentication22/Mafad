/**
 * Comprehensive Binance-Listed Cryptocurrency Assets & Networks
 * Supports all Binance spot assets with multi-chain deposit options.
 */

export interface CryptoNetworkOption {
  id: string; // Unique network key used for address derivation (e.g. TRC20, BEP20, ERC20, BTC, SOL)
  name: string; // Full network title
  protocol: string; // Ticker / standard (e.g., TRC-20, BEP-20)
  fee: string; // Estimated fee
  speed: string; // Estimated speed
  confirmations: number;
  recommended?: boolean;
}

export interface CryptoDepositAsset {
  symbol: string;
  name: string;
  nameFa: string;
  category: 'stablecoin' | 'major' | 'layer1' | 'defi' | 'meme' | 'binance';
  color: string;
  badgeBg: string;
  networks: CryptoNetworkOption[];
}

export const STANDARD_DEFAULT_NETWORKS: CryptoNetworkOption[] = [
  { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
  { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.80', speed: '~2 min', confirmations: 12 },
  { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Nitro', fee: '~$0.08', speed: '~2 sec', confirmations: 20 },
  { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32 },
  { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 30 },
  { id: 'TRC20', name: 'Tron (TRC20)', protocol: 'TRC-20', fee: '~$0.80', speed: '~1 min', confirmations: 19 }
];

export const ALL_DEPOSIT_ASSETS: CryptoDepositAsset[] = [
  // 1. USDT (Default Asset)
  {
    symbol: 'USDT',
    name: 'Tether USD',
    nameFa: 'تتر دلار',
    category: 'stablecoin',
    color: '#26A17B',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    networks: [
      { id: 'TRC20', name: 'Tron (TRC20)', protocol: 'TRC-20', fee: '~$0.80', speed: '~1 min', confirmations: 19, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$3.20', speed: '~3 min', confirmations: 12 },
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32 },
      { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Nitro', fee: '~$0.10', speed: '~2 sec', confirmations: 20 },
      { id: 'BASE', name: 'Base Network', protocol: 'OP Stack', fee: '~$0.05', speed: '~2 sec', confirmations: 15 },
      { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 64 },
      { id: 'TON', name: 'TON Network', protocol: 'TON-Jetton', fee: '~$0.10', speed: '~5 sec', confirmations: 10 },
      { id: 'OPBNB', name: 'opBNB Mainnet', protocol: 'opBNB', fee: '~$0.005', speed: '~1 sec', confirmations: 10 },
      { id: 'AVAX', name: 'Avalanche C-Chain', protocol: 'C-Chain', fee: '~$0.20', speed: '~3 sec', confirmations: 12 }
    ]
  },
  // 2. BTC
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    nameFa: 'بیت‌کوین',
    category: 'major',
    color: '#F7931A',
    badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    networks: [
      { id: 'BTC', name: 'Bitcoin (BTC Mainnet)', protocol: 'Native BTC', fee: '~$1.50', speed: '~10-30 min', confirmations: 2, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain (BTCB)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'ARBITRUM', name: 'Arbitrum One (WBTC)', protocol: 'Nitro', fee: '~$0.10', speed: '~2 sec', confirmations: 20 }
    ]
  },
  // 3. ETH
  {
    symbol: 'ETH',
    name: 'Ethereum',
    nameFa: 'اتریوم',
    category: 'major',
    color: '#627EEA',
    badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20 Mainnet)', protocol: 'Native ETH', fee: '~$2.80', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Arbitrum Nitro', fee: '~$0.10', speed: '~2 sec', confirmations: 20 },
      { id: 'BASE', name: 'Base Network', protocol: 'Base OP', fee: '~$0.05', speed: '~2 sec', confirmations: 15 },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 30 }
    ]
  },
  // 4. SOL
  {
    symbol: 'SOL',
    name: 'Solana',
    nameFa: 'سولانا',
    category: 'layer1',
    color: '#14F195',
    badgeBg: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
    networks: [
      { id: 'SOL', name: 'Solana Mainnet (SOL)', protocol: 'Native SOL', fee: '~$0.01', speed: '~400 ms', confirmations: 32, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain (Binance-Peg SOL)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 5. BNB
  {
    symbol: 'BNB',
    name: 'BNB / Binance Coin',
    nameFa: 'بایننس کوین',
    category: 'major',
    color: '#F3BA2F',
    badgeBg: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'Native BNB', fee: '~$0.12', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'OPBNB', name: 'opBNB Mainnet', protocol: 'opBNB L2', fee: '~$0.005', speed: '~1 sec', confirmations: 10 }
    ]
  },
  // 6. USDC
  {
    symbol: 'USDC',
    name: 'USD Coin',
    nameFa: 'یو اس دی سی',
    category: 'stablecoin',
    color: '#2775CA',
    badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'SOL', name: 'Solana (SPL Native)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32 },
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Arbitrum', fee: '~$0.10', speed: '~2 sec', confirmations: 20 },
      { id: 'BASE', name: 'Base Network', protocol: 'Base', fee: '~$0.05', speed: '~2 sec', confirmations: 15 },
      { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 30 },
      { id: 'TRC20', name: 'Tron (TRC20)', protocol: 'TRC-20', fee: '~$0.80', speed: '~1 min', confirmations: 19 }
    ]
  },
  // 7. TRX
  {
    symbol: 'TRX',
    name: 'TRON',
    nameFa: 'ترون',
    category: 'layer1',
    color: '#EF0027',
    badgeBg: 'bg-red-500/10 text-red-400 border-red-500/30',
    networks: [
      { id: 'TRC20', name: 'TRON Mainnet (TRC20)', protocol: 'Native TRX', fee: '~$0.05', speed: '~1 min', confirmations: 19, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 8. XRP
  {
    symbol: 'XRP',
    name: 'XRP / Ripple',
    nameFa: 'ریپل',
    category: 'major',
    color: '#23292F',
    badgeBg: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
    networks: [
      { id: 'XRP', name: 'XRP Ledger (XRPL)', protocol: 'Native XRP', fee: '~$0.02', speed: '~4 sec', confirmations: 1, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain (Binance-Peg XRP)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 9. DOGE
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    nameFa: 'دوج‌کوین',
    category: 'meme',
    color: '#C2A633',
    badgeBg: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    networks: [
      { id: 'DOGE', name: 'Dogecoin Mainnet (DOGE)', protocol: 'Native DOGE', fee: '~$0.10', speed: '~1 min', confirmations: 6, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 10. ADA
  {
    symbol: 'ADA',
    name: 'Cardano',
    nameFa: 'کاردانو',
    category: 'layer1',
    color: '#0033AD',
    badgeBg: 'bg-blue-600/10 text-blue-400 border-blue-600/30',
    networks: [
      { id: 'ADA', name: 'Cardano Mainnet (ADA)', protocol: 'Shelley', fee: '~$0.15', speed: '~2 min', confirmations: 15, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 11. SUI
  {
    symbol: 'SUI',
    name: 'Sui Network',
    nameFa: 'سویی',
    category: 'layer1',
    color: '#4DA2FF',
    badgeBg: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
    networks: [
      { id: 'SUI', name: 'Sui Mainnet (SUI)', protocol: 'Native SUI', fee: '~$0.005', speed: '~1 sec', confirmations: 1, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 12. TON
  {
    symbol: 'TON',
    name: 'Toncoin',
    nameFa: 'تون‌کوین',
    category: 'layer1',
    color: '#0088CC',
    badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
    networks: [
      { id: 'TON', name: 'The Open Network (TON)', protocol: 'Native TON', fee: '~$0.05', speed: '~5 sec', confirmations: 10, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 13. PEPE
  {
    symbol: 'PEPE',
    name: 'Pepe',
    nameFa: 'پپه',
    category: 'meme',
    color: '#55AC59',
    badgeBg: 'bg-green-500/10 text-green-400 border-green-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 14. SHIB
  {
    symbol: 'SHIB',
    name: 'Shiba Inu',
    nameFa: 'شیبا اینو',
    category: 'meme',
    color: '#FFA409',
    badgeBg: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 15. AVAX
  {
    symbol: 'AVAX',
    name: 'Avalanche',
    nameFa: 'آوالانچ',
    category: 'layer1',
    color: '#E84142',
    badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    networks: [
      { id: 'AVAX', name: 'Avalanche C-Chain', protocol: 'C-Chain', fee: '~$0.15', speed: '~2 sec', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 16. LINK
  {
    symbol: 'LINK',
    name: 'Chainlink',
    nameFa: 'چین‌لینک',
    category: 'defi',
    color: '#375BD2',
    badgeBg: 'bg-blue-600/10 text-blue-400 border-blue-600/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 17. NEAR
  {
    symbol: 'NEAR',
    name: 'NEAR Protocol',
    nameFa: 'نیر پروتکل',
    category: 'layer1',
    color: '#000000',
    badgeBg: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
    networks: [
      { id: 'NEAR', name: 'NEAR Protocol Mainnet', protocol: 'Native NEAR', fee: '~$0.01', speed: '~2 sec', confirmations: 10, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 18. DOT
  {
    symbol: 'DOT',
    name: 'Polkadot',
    nameFa: 'پولکادات',
    category: 'layer1',
    color: '#E6007A',
    badgeBg: 'bg-pink-500/10 text-pink-400 border-pink-500/30',
    networks: [
      { id: 'DOT', name: 'Polkadot Relay Chain', protocol: 'Native DOT', fee: '~$0.10', speed: '~1 min', confirmations: 10, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 19. LTC
  {
    symbol: 'LTC',
    name: 'Litecoin',
    nameFa: 'لایت‌کوین',
    category: 'major',
    color: '#345D9D',
    badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    networks: [
      { id: 'LTC', name: 'Litecoin Mainnet (LTC)', protocol: 'Native LTC', fee: '~$0.05', speed: '~5 min', confirmations: 4, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 20. BCH
  {
    symbol: 'BCH',
    name: 'Bitcoin Cash',
    nameFa: 'بیت‌کوین کش',
    category: 'major',
    color: '#8DC351',
    badgeBg: 'bg-lime-500/10 text-lime-400 border-lime-500/30',
    networks: [
      { id: 'BCH', name: 'Bitcoin Cash Mainnet', protocol: 'Native BCH', fee: '~$0.05', speed: '~10 min', confirmations: 2, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 21. APT
  {
    symbol: 'APT',
    name: 'Aptos',
    nameFa: 'آپتوس',
    category: 'layer1',
    color: '#222222',
    badgeBg: 'bg-slate-400/10 text-slate-300 border-slate-400/30',
    networks: [
      { id: 'APT', name: 'Aptos Mainnet', protocol: 'Native APT', fee: '~$0.01', speed: '~1 sec', confirmations: 1, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 22. UNI
  {
    symbol: 'UNI',
    name: 'Uniswap',
    nameFa: 'یونی‌سواپ',
    category: 'defi',
    color: '#FF007A',
    badgeBg: 'bg-pink-500/10 text-pink-400 border-pink-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 23. HBAR
  {
    symbol: 'HBAR',
    name: 'Hedera',
    nameFa: 'هدرا هش‌گراف',
    category: 'layer1',
    color: '#00A887',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 24. XLM
  {
    symbol: 'XLM',
    name: 'Stellar',
    nameFa: 'استلار',
    category: 'major',
    color: '#14B6EB',
    badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (Binance-Peg XLM)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 25. ATOM
  {
    symbol: 'ATOM',
    name: 'Cosmos',
    nameFa: 'کازماس',
    category: 'layer1',
    color: '#2E3148',
    badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 26. ETC
  {
    symbol: 'ETC',
    name: 'Ethereum Classic',
    nameFa: 'اتریوم کلاسیک',
    category: 'major',
    color: '#34FA99',
    badgeBg: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (ETC)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 27. FIL
  {
    symbol: 'FIL',
    name: 'Filecoin',
    nameFa: 'فایل‌کوین',
    category: 'defi',
    color: '#0090FF',
    badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (FIL)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 28. KAS
  {
    symbol: 'KAS',
    name: 'Kaspa',
    nameFa: 'کاسپا',
    category: 'layer1',
    color: '#70C7BA',
    badgeBg: 'bg-teal-500/10 text-teal-300 border-teal-500/30',
    networks: [
      { id: 'KAS', name: 'Kaspa Mainnet', protocol: 'Native KAS', fee: '~$0.001', speed: '~1 sec', confirmations: 10, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 29. TIA
  {
    symbol: 'TIA',
    name: 'Celestia',
    nameFa: 'سلستیا',
    category: 'layer1',
    color: '#7B2BF9',
    badgeBg: 'bg-purple-600/10 text-purple-400 border-purple-600/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 30. FET
  {
    symbol: 'FET',
    name: 'Artificial Superintelligence',
    nameFa: 'هوش مصنوعی فچ',
    category: 'defi',
    color: '#1D2554',
    badgeBg: 'bg-indigo-600/10 text-indigo-400 border-indigo-600/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 31. RENDER
  {
    symbol: 'RENDER',
    name: 'Render Network',
    nameFa: 'رندر',
    category: 'defi',
    color: '#E5192D',
    badgeBg: 'bg-red-500/10 text-red-400 border-red-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL Native)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.80', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 32. INJ
  {
    symbol: 'INJ',
    name: 'Injective',
    nameFa: 'اینجکتیو',
    category: 'layer1',
    color: '#00F2FE',
    badgeBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 33. OP
  {
    symbol: 'OP',
    name: 'Optimism',
    nameFa: 'آپتیمیزم',
    category: 'layer1',
    color: '#FF0420',
    badgeBg: 'bg-red-500/10 text-red-400 border-red-500/30',
    networks: [
      { id: 'OPTIMISM', name: 'OP Mainnet', protocol: 'Optimism L2', fee: '~$0.08', speed: '~2 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 34. ARB
  {
    symbol: 'ARB',
    name: 'Arbitrum',
    nameFa: 'آربیتروم',
    category: 'layer1',
    color: '#28A0F0',
    badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
    networks: [
      { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Nitro', fee: '~$0.08', speed: '~2 sec', confirmations: 20, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 35. FLOKI
  {
    symbol: 'FLOKI',
    name: 'Floki',
    nameFa: 'فلوکی',
    category: 'meme',
    color: '#F48C06',
    badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 36. BONK
  {
    symbol: 'BONK',
    name: 'Bonk',
    nameFa: 'بانک',
    category: 'meme',
    color: '#FF8800',
    badgeBg: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 37. WIF
  {
    symbol: 'WIF',
    name: 'dogwifhat',
    nameFa: 'ویف',
    category: 'meme',
    color: '#AB7A4E',
    badgeBg: 'bg-stone-500/10 text-stone-300 border-stone-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 38. BOME
  {
    symbol: 'BOME',
    name: 'BOOK OF MEME',
    nameFa: 'بوک آف میم',
    category: 'meme',
    color: '#10B981',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 39. NOT
  {
    symbol: 'NOT',
    name: 'Notcoin',
    nameFa: 'نات‌کوین',
    category: 'binance',
    color: '#000000',
    badgeBg: 'bg-slate-400/10 text-slate-200 border-slate-400/30',
    networks: [
      { id: 'TON', name: 'TON Network', protocol: 'TON Jetton', fee: '~$0.05', speed: '~5 sec', confirmations: 10, recommended: true }
    ]
  },
  // 40. DOGS
  {
    symbol: 'DOGS',
    name: 'DOGS',
    nameFa: 'داگز',
    category: 'binance',
    color: '#222222',
    badgeBg: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
    networks: [
      { id: 'TON', name: 'TON Network', protocol: 'TON Jetton', fee: '~$0.05', speed: '~5 sec', confirmations: 10, recommended: true }
    ]
  },
  // 41. NEIRO
  {
    symbol: 'NEIRO',
    name: 'First Neiro on Ethereum',
    nameFa: 'نیرو',
    category: 'meme',
    color: '#FBBF24',
    badgeBg: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32 }
    ]
  },
  // 42. CATI
  {
    symbol: 'CATI',
    name: 'Catizen',
    nameFa: 'کتیزن',
    category: 'binance',
    color: '#F59E0B',
    badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    networks: [
      { id: 'TON', name: 'TON Network', protocol: 'TON Jetton', fee: '~$0.05', speed: '~5 sec', confirmations: 10, recommended: true }
    ]
  },
  // 43. HMSTR
  {
    symbol: 'HMSTR',
    name: 'Hamster Kombat',
    nameFa: 'همستر کامبت',
    category: 'binance',
    color: '#E11D48',
    badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    networks: [
      { id: 'TON', name: 'TON Network', protocol: 'TON Jetton', fee: '~$0.05', speed: '~5 sec', confirmations: 10, recommended: true }
    ]
  },
  // 44. ENA
  {
    symbol: 'ENA',
    name: 'Ethena',
    nameFa: 'اتنا',
    category: 'defi',
    color: '#6366F1',
    badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 45. REZ
  {
    symbol: 'REZ',
    name: 'Renzo',
    nameFa: 'رنزو',
    category: 'defi',
    color: '#3B82F6',
    badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 46. BB
  {
    symbol: 'BB',
    name: 'BounceBit',
    nameFa: 'بانس‌بیت',
    category: 'binance',
    color: '#F43F5E',
    badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 47. IO
  {
    symbol: 'IO',
    name: 'io.net',
    nameFa: 'آی‌او نت',
    category: 'defi',
    color: '#10B981',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 48. ZK
  {
    symbol: 'ZK',
    name: 'ZKsync',
    nameFa: 'زد‌کی‌سینک',
    category: 'layer1',
    color: '#8B5CF6',
    badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 49. LISTA
  {
    symbol: 'LISTA',
    name: 'Lista DAO',
    nameFa: 'لیستا دائو',
    category: 'defi',
    color: '#06B6D4',
    badgeBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 50. ZRO
  {
    symbol: 'ZRO',
    name: 'LayerZero',
    nameFa: 'لیرزیرو',
    category: 'binance',
    color: '#000000',
    badgeBg: 'bg-slate-400/10 text-slate-300 border-slate-400/30',
    networks: [
      { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Nitro', fee: '~$0.08', speed: '~2 sec', confirmations: 20, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 51. BANANA
  {
    symbol: 'BANANA',
    name: 'Banana Gun',
    nameFa: 'بنانا گان',
    category: 'defi',
    color: '#FACC15',
    badgeBg: 'bg-yellow-400/10 text-yellow-300 border-yellow-400/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true }
    ]
  },
  // 52. TURBO
  {
    symbol: 'TURBO',
    name: 'Turbo',
    nameFa: 'توربو',
    category: 'meme',
    color: '#EC4899',
    badgeBg: 'bg-pink-500/10 text-pink-400 border-pink-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32 }
    ]
  },
  // 53. MOODENG
  {
    symbol: 'MOODENG',
    name: 'Moo Deng',
    nameFa: 'مو دنگ',
    category: 'meme',
    color: '#F472B6',
    badgeBg: 'bg-pink-400/10 text-pink-300 border-pink-400/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 54. GOAT
  {
    symbol: 'GOAT',
    name: 'Goatseus Maximus',
    nameFa: 'گوت',
    category: 'meme',
    color: '#A855F7',
    badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 55. PNUT
  {
    symbol: 'PNUT',
    name: 'Peanut the Squirrel',
    nameFa: 'پینات',
    category: 'meme',
    color: '#D97706',
    badgeBg: 'bg-amber-600/10 text-amber-400 border-amber-600/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 56. ACT
  {
    symbol: 'ACT',
    name: 'Act I : The AI Prophecy',
    nameFa: 'اکت',
    category: 'meme',
    color: '#6366F1',
    badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 57. THE
  {
    symbol: 'THE',
    name: 'THENA',
    nameFa: 'تینا',
    category: 'defi',
    color: '#0284C7',
    badgeBg: 'bg-sky-600/10 text-sky-400 border-sky-600/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 58. ME
  {
    symbol: 'ME',
    name: 'Magic Eden',
    nameFa: 'مجیک ادن',
    category: 'binance',
    color: '#E11D48',
    badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 59. PENDLE
  {
    symbol: 'PENDLE',
    name: 'Pendle',
    nameFa: 'پندل',
    category: 'defi',
    color: '#06B6D4',
    badgeBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    networks: [
      { id: 'ARBITRUM', name: 'Arbitrum One', protocol: 'Nitro', fee: '~$0.08', speed: '~2 sec', confirmations: 20, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 60. JUP
  {
    symbol: 'JUP',
    name: 'Jupiter',
    nameFa: 'ژوپیتر',
    category: 'defi',
    color: '#F97316',
    badgeBg: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 61. W
  {
    symbol: 'W',
    name: 'Wormhole',
    nameFa: 'ورم‌هول',
    category: 'binance',
    color: '#000000',
    badgeBg: 'bg-slate-400/10 text-slate-300 border-slate-400/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 62. STRK
  {
    symbol: 'STRK',
    name: 'Starknet',
    nameFa: 'استارک‌نت',
    category: 'layer1',
    color: '#6366F1',
    badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true }
    ]
  },
  // 63. ONDO
  {
    symbol: 'ONDO',
    name: 'Ondo Finance',
    nameFa: 'اوندو',
    category: 'defi',
    color: '#1E293B',
    badgeBg: 'bg-slate-700/20 text-slate-300 border-slate-700/40',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32 }
    ]
  },
  // 64. SEI
  {
    symbol: 'SEI',
    name: 'Sei',
    nameFa: 'سی',
    category: 'layer1',
    color: '#991B1B',
    badgeBg: 'bg-red-800/10 text-red-400 border-red-800/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 65. DYDX
  {
    symbol: 'DYDX',
    name: 'dYdX',
    nameFa: 'دی‌وای‌دی‌ایکس',
    category: 'defi',
    color: '#6966FF',
    badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true }
    ]
  },
  // 66. AXS
  {
    symbol: 'AXS',
    name: 'Axie Infinity',
    nameFa: 'اکسی اینفینیتی',
    category: 'binance',
    color: '#0055FF',
    badgeBg: 'bg-blue-600/10 text-blue-400 border-blue-600/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 67. GALA
  {
    symbol: 'GALA',
    name: 'Gala Games',
    nameFa: 'گالا',
    category: 'binance',
    color: '#111827',
    badgeBg: 'bg-slate-600/10 text-slate-300 border-slate-600/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 68. SAND
  {
    symbol: 'SAND',
    name: 'The Sandbox',
    nameFa: 'سندباکس',
    category: 'binance',
    color: '#0084FF',
    badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 30 }
    ]
  },
  // 69. MANA
  {
    symbol: 'MANA',
    name: 'Decentraland',
    nameFa: 'دیسنترالند',
    category: 'binance',
    color: '#FF2D55',
    badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 30 }
    ]
  },
  // 70. AAVE
  {
    symbol: 'AAVE',
    name: 'Aave',
    nameFa: 'آوه',
    category: 'defi',
    color: '#B6509E',
    badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 71. FTM
  {
    symbol: 'FTM',
    name: 'Fantom / Sonic',
    nameFa: 'فانتوم',
    category: 'layer1',
    color: '#1969FF',
    badgeBg: 'bg-blue-600/10 text-blue-400 border-blue-600/30',
    networks: [
      { id: 'FTM', name: 'Fantom Opera', protocol: 'Opera', fee: '~$0.02', speed: '~1 sec', confirmations: 10, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 72. CAKE
  {
    symbol: 'CAKE',
    name: 'PancakeSwap',
    nameFa: 'پنکیک‌سواپ',
    category: 'defi',
    color: '#D1884F',
    badgeBg: 'bg-amber-600/10 text-amber-400 border-amber-600/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true }
    ]
  },
  // 73. 1INCH
  {
    symbol: '1INCH',
    name: '1inch Network',
    nameFa: 'وان اینچ',
    category: 'defi',
    color: '#1E293B',
    badgeBg: 'bg-slate-700/20 text-slate-300 border-slate-700/40',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 74. SUSHI
  {
    symbol: 'SUSHI',
    name: 'Sushi',
    nameFa: 'سوشی‌سواپ',
    category: 'defi',
    color: '#FA52A0',
    badgeBg: 'bg-pink-500/10 text-pink-400 border-pink-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 75. TAO
  {
    symbol: 'TAO',
    name: 'Bittensor',
    nameFa: 'بیت‌تنسور',
    category: 'layer1',
    color: '#2B2B2B',
    badgeBg: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 76. TRUMP
  {
    symbol: 'TRUMP',
    name: 'OFFICIAL TRUMP',
    nameFa: 'ترامپ',
    category: 'meme',
    color: '#DC2626',
    badgeBg: 'bg-red-600/10 text-red-400 border-red-600/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 77. MELANIA
  {
    symbol: 'MELANIA',
    name: 'Melania Meme',
    nameFa: 'ملانیا',
    category: 'meme',
    color: '#9333EA',
    badgeBg: 'bg-purple-600/10 text-purple-400 border-purple-600/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 78. VIRTUAL
  {
    symbol: 'VIRTUAL',
    name: 'Virtuals Protocol',
    nameFa: 'ویرچوالز',
    category: 'defi',
    color: '#0EA5E9',
    badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
    networks: [
      { id: 'BASE', name: 'Base Network', protocol: 'Base', fee: '~$0.05', speed: '~2 sec', confirmations: 15, recommended: true }
    ]
  },
  // 79. AI16Z
  {
    symbol: 'AI16Z',
    name: 'ai16z',
    nameFa: 'ای‌آی۱۶زد',
    category: 'defi',
    color: '#10B981',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 80. SONIC
  {
    symbol: 'SONIC',
    name: 'Sonic SVM',
    nameFa: 'سونیک',
    category: 'layer1',
    color: '#0284C7',
    badgeBg: 'bg-sky-600/10 text-sky-400 border-sky-600/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 81. PENGU
  {
    symbol: 'PENGU',
    name: 'Pudgy Penguins',
    nameFa: 'پنگوئن',
    category: 'meme',
    color: '#38BDF8',
    badgeBg: 'bg-sky-400/10 text-sky-300 border-sky-400/30',
    networks: [
      { id: 'SOL', name: 'Solana (SPL)', protocol: 'SPL', fee: '~$0.01', speed: '~1 sec', confirmations: 32, recommended: true }
    ]
  },
  // 82. POL
  {
    symbol: 'POL',
    name: 'Polygon Ecosystem Token',
    nameFa: 'پالیگان اکوسیستم',
    category: 'layer1',
    color: '#8247E5',
    badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    networks: [
      { id: 'POLYGON', name: 'Polygon PoS (POL Native)', protocol: 'PoS', fee: '~$0.03', speed: '~5 sec', confirmations: 32, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.80', speed: '~2 min', confirmations: 12 },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 }
    ]
  },
  // 83. FDUSD
  {
    symbol: 'FDUSD',
    name: 'First Digital USD',
    nameFa: 'اف‌دی یو‌اس‌دی',
    category: 'stablecoin',
    color: '#0052FF',
    badgeBg: 'bg-blue-600/10 text-blue-400 border-blue-600/30',
    networks: [
      { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15, recommended: true },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 84. TUSD
  {
    symbol: 'TUSD',
    name: 'TrueUSD',
    nameFa: 'ترو یو‌اس‌دی',
    category: 'stablecoin',
    color: '#1B314F',
    badgeBg: 'bg-slate-700/20 text-slate-300 border-slate-700/40',
    networks: [
      { id: 'TRC20', name: 'Tron (TRC20)', protocol: 'TRC-20', fee: '~$0.80', speed: '~1 min', confirmations: 19, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12 }
    ]
  },
  // 85. DAI
  {
    symbol: 'DAI',
    name: 'Dai Stablecoin',
    nameFa: 'دای',
    category: 'stablecoin',
    color: '#F5AC37',
    badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    networks: [
      { id: 'ERC20', name: 'Ethereum (ERC20)', protocol: 'ERC-20', fee: '~$2.50', speed: '~2 min', confirmations: 12, recommended: true },
      { id: 'BEP20', name: 'BNB Smart Chain', protocol: 'BEP-20', fee: '~$0.15', speed: '~3 sec', confirmations: 15 },
      { id: 'POLYGON', name: 'Polygon PoS', protocol: 'PoS', fee: '~$0.05', speed: '~5 sec', confirmations: 30 }
    ]
  }
];

/**
 * Resolves ANY token that exists on Binance!
 * If not in the pre-compiled top assets, dynamically generates a valid CryptoDepositAsset.
 */
export function resolveDepositAsset(rawSymbol: string): CryptoDepositAsset {
  const clean = (rawSymbol || 'USDT').toUpperCase().trim();
  const existing = ALL_DEPOSIT_ASSETS.find(a => a.symbol === clean);
  if (existing) {
    return existing;
  }

  // Dynamic asset generator for ANY Binance coin requested
  const colors = ['#26A17B', '#F7931A', '#627EEA', '#14F195', '#F3BA2F', '#0088CC', '#E84142', '#375BD2', '#7B2BF9'];
  const hash = clean.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const color = colors[hash % colors.length];

  return {
    symbol: clean,
    name: `${clean}`,
    nameFa: `${clean}`,
    category: 'binance',
    color,
    badgeBg: 'bg-[#0071e3]/10 text-[#2997ff] border-[#0071e3]/30',
    networks: STANDARD_DEFAULT_NETWORKS
  };
}
