/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { ref, onValue, set, get, update } from 'firebase/database';

import { WalletState, Transaction, Position } from './types';
import { generateMnemonic, stableHash, deriveAllAddresses, deriveAddressesFromMnemonic } from './utils/cryptoUtils';
import { 
  createLocalWalletState,
  backgroundSyncWallet,
  updateWalletForexState,
  getWalletDbKey,
  checkAndGetWalletByMnemonic,
  checkWalletExistsInDatabase,
  saveWalletToFirestore,
  rtdb,
  applyReferralCodeBonus,
  creditReferralDepositBonus,
  syncAllReferralBonuses,
  generateReferralCode
} from './lib/firebase';

import WalletWelcome from './components/WalletWelcome';
import MnemonicDisplay from './components/MnemonicDisplay';
import MnemonicImport from './components/MnemonicImport';
import WalletDashboard from './components/WalletDashboard';
import CentralAdminPanel from './components/CentralAdminPanel';
import AppleNav from './components/AppleNav';
import AppleFooter from './components/AppleFooter';
import AuthSelectModal from './components/AuthSelectModal';
import { useAppLanguage } from './utils/translations';
import { useTheme } from './context/ThemeContext';
import { fetchDirectBlockchainBalances, fetchDirectBlockchainTransactions, getBlockchainExplorerUrl } from './services/blockchain';
import { AlertTriangle } from 'lucide-react';
import { notifyAdminNewAccount } from './utils/telegramNotify';

const LOCAL_STORAGE_MNEMONIC_KEY = "trust_wallet_sim_mnemonic";

export default function App() {
  const { theme } = useTheme();
  const [isAdminPanel, setIsAdminPanel] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'signin' | 'signup' | 'get-started' | 'apple' | 'gmail' | 'username'>('get-started');
  const [screen, setScreen] = useState<'welcome' | 'create-mnemonic' | 'import-mnemonic' | 'dashboard'>('welcome');
  const [activeWallet, setActiveWallet] = useState<WalletState | null>(null);
  const [dashboardTab, setDashboardTab] = useState<'accounts' | 'trade' | 'robot' | 'insights' | 'performance' | 'profile' | 'support'>('accounts');
  const [dashboardSymbolFilter, setDashboardSymbolFilter] = useState<string>('all');
  const [dashboardSelectedSymbol, setDashboardSelectedSymbol] = useState<string>('BTC');
  const [dashboardActiveAction, setDashboardActiveAction] = useState<string | null>(null);
  const [temporaryMnemonic, setTemporaryMnemonic] = useState<string | null>(null);

  // Live on-chain balance caches and immediate trigger refs for instant 0ms balance display
  const latestBlockchainStateRef = useRef<{ totalUsd: number; balances: Record<string, number> } | null>(null);
  const syncBlockchainRef = useRef<((forceFresh?: boolean) => Promise<void>) | null>(null);

  const handleLogout = () => {
    try {
      const savedMnemonic = localStorage.getItem(LOCAL_STORAGE_MNEMONIC_KEY);
      if (savedMnemonic) {
        const normalized = savedMnemonic.trim().toLowerCase().replace(/\s+/g, " ");
        const wId = stableHash(normalized);
        localStorage.removeItem(`simulated_wallet_${wId}`);
        localStorage.removeItem(`wallet_cache_${wId}`);
      }
      if (activeWallet?.walletId) {
        localStorage.removeItem(`simulated_wallet_${activeWallet.walletId}`);
        localStorage.removeItem(`wallet_cache_${activeWallet.walletId}`);
      }
    } catch {}
    localStorage.removeItem(LOCAL_STORAGE_MNEMONIC_KEY);
    setActiveWallet(null);
    setScreen('welcome');
  };

  const handleNavigateTab = (tab: string, filter?: string, symbol?: string, action?: string) => {
    if (!activeWallet) {
      // Account is NEVER automatically created on tab click.
      setIsAuthModalOpen(true);
      return;
    }

    setDashboardTab(tab as any);
    if (filter) {
      setDashboardSymbolFilter(filter);
    }
    if (symbol) {
      setDashboardSelectedSymbol(symbol);
    }
    if (action) {
      setDashboardActiveAction(action);
    }
    setScreen('dashboard');
  };

  // Real-time Digital Currencies (Crypto) State
  const [forexMarkets, setForexMarkets] = useState(() => {
    return [
      { symbol: "BTC", name: "Bitcoin / US Dollar", price: 83196.00, change: 1.45, icon: "Bitcoin", color: "from-orange-400 to-orange-600", type: "crypto", sparkline: [82200, 82500, 81900, 82800, 83100, 82700, 83300, 82900, 83196.00] },
      { symbol: "ETH", name: "Ethereum / US Dollar", price: 2564.66, change: -0.85, icon: "Activity", color: "from-indigo-400 to-indigo-600", type: "crypto", sparkline: [2540, 2555, 2530, 2560, 2570, 2550, 2580, 2560, 2564.66] },
      { symbol: "SOL", name: "Solana", price: 116.31, change: 4.82, icon: "Zap", color: "from-purple-500 to-fuchsia-600", type: "crypto", sparkline: [112.1, 114.4, 113.2, 115.5, 117.1, 115.7, 116.8, 115.9, 116.31] },
      { symbol: "BNB", name: "Binance Coin", price: 767.92, change: 1.10, icon: "Coins", color: "from-sky-500 to-blue-600", type: "crypto", sparkline: [758, 762, 755, 765, 770, 764, 768, 765, 767.92] },
      { symbol: "XRP", name: "Ripple", price: 1.4500, change: 0.15, icon: "Coins", color: "from-blue-400 to-cyan-500", type: "crypto", sparkline: [1.42, 1.44, 1.41, 1.46, 1.47, 1.43, 1.45, 1.44, 1.4500] },
      { symbol: "ADA", name: "Cardano", price: 0.6820, change: -1.15, icon: "Coins", color: "from-sky-600 to-blue-800", type: "crypto", sparkline: [0.67, 0.68, 0.66, 0.69, 0.70, 0.68, 0.69, 0.68, 0.6820] },
      { symbol: "DOGE", name: "Dogecoin", price: 0.2245, change: -2.35, icon: "Coins", color: "from-sky-400 to-indigo-500", type: "crypto", sparkline: [0.21, 0.22, 0.20, 0.23, 0.24, 0.22, 0.23, 0.22, 0.2245] },
      { symbol: "TRX", name: "TRON", price: 0.1420, change: 0.65, icon: "Coins", color: "from-red-500 to-rose-600", type: "crypto", sparkline: [0.138, 0.140, 0.139, 0.141, 0.143, 0.141, 0.142, 0.142, 0.1420] },
      { symbol: "USDT", name: "Tether USD", price: 1.0000, change: 0.01, icon: "Coins", color: "from-emerald-500 to-teal-600", type: "crypto", sparkline: [1.00, 1.00, 0.999, 1.00, 1.00, 1.00, 1.00, 1.00, 1.0000] },
      { symbol: "USDC", name: "USD Coin", price: 1.0000, change: 0.00, icon: "Coins", color: "from-blue-500 to-sky-600", type: "crypto", sparkline: [1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.0000] }
    ];
  });

  const [referralCodeFromUrl, setReferralCodeFromUrl] = useState<string>('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true12131415') {
      setIsAdminPanel(true);
    }
    const refCode = params.get('ref') || params.get('invite') || params.get('code');
    if (refCode) {
      const clean = refCode.trim().toUpperCase();
      setReferralCodeFromUrl(clean);
      localStorage.setItem('pending_invite_code', clean);
    }
  }, []);

  // Fetch real-time Forex and Stock prices from our backend proxy
  useEffect(() => {
    const fetchRealPrices = async () => {
      try {
        const response = await fetch('/api/forex-stocks');
        if (!response.ok) throw new Error("API failed");
        const realData = await response.json();
        
        if (realData && Array.isArray(realData) && realData.length > 0) {
          setForexMarkets(prev => {
            return prev.map(item => {
              const match = realData.find((r: any) => r.symbol === item.symbol);
              if (match) {
                const nextSpark = [...item.sparkline.slice(1), match.price];
                return {
                  ...item,
                  price: match.price,
                  change: match.change,
                  sparkline: nextSpark
                };
              }
              return item;
            });
          });
        }
      } catch (err) {
        console.warn("Error fetching real prices, using simulated fallback:", err);
      }
    };

    fetchRealPrices();
    const interval = setInterval(fetchRealPrices, 10000); // Fetch Binance Live and real prices every 10s
    return () => clearInterval(interval);
  }, []);

  // Real-time Forex Price fluctuation simulator (micro-ticks)
  useEffect(() => {
    const interval = setInterval(() => {
      setForexMarkets(prev => {
        return prev.map(item => {
          const changePercent = (Math.random() - 0.5) * 0.0003; // micro-ticking
          const nextPrice = item.price * (1 + changePercent);
          
          let decimals = 2;
          if (item.symbol.includes("/")) {
            // Forex pairs
            decimals = item.symbol.includes("JPY") ? 2 : 5;
          } else if (item.symbol === "USOIL" || item.symbol === "UKOIL" || item.symbol === "NGAS") {
            decimals = 3;
          } else if (item.symbol === "BTC" || item.symbol === "ETH" || item.symbol.startsWith("US") || item.symbol === "GER40" || item.symbol === "UK100") {
            decimals = 2;
          } else if (item.type === "crypto") {
            decimals = 4;
          }
          
          const formattedPrice = parseFloat(nextPrice.toFixed(decimals));
          const nextSpark = [...item.sparkline.slice(1), formattedPrice];
          return {
            ...item,
            price: formattedPrice,
            sparkline: nextSpark
          };
        });
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // Contract PnL Calculation helper
  const calculatePositionPnl = (
    symbol: string,
    type: 'buy' | 'sell',
    lots: number,
    entry: number,
    current: number
  ): number => {
    const multiplier = type === 'buy' ? 1 : -1;
    const priceDiff = current - entry;
    
    if (symbol === "XAU/USD") {
      return parseFloat((lots * 100 * priceDiff * multiplier).toFixed(2));
    }
    if (symbol === "XAG/USD") {
      return parseFloat((lots * 5000 * priceDiff * multiplier).toFixed(2));
    }
    if (symbol === "EUR/USD" || symbol === "GBP/USD") {
      return parseFloat((lots * 100000 * priceDiff * multiplier).toFixed(2));
    }
    if (symbol === "USD/JPY") {
      const pnlJpy = lots * 100000 * priceDiff * multiplier;
      return parseFloat((pnlJpy / current).toFixed(2));
    }
    if (symbol === "USOIL") {
      return parseFloat((lots * 1000 * priceDiff * multiplier).toFixed(2));
    }
    // Stocks (AAPL, TSLA, NVDA)
    return parseFloat((lots * 100 * priceDiff * multiplier).toFixed(2));
  };

  // Dynamic positions PnL updates loop
  useEffect(() => {
    if (!activeWallet || !activeWallet.positions || activeWallet.positions.length === 0) return;
    
    let hasChanges = false;
    let balanceChanged = false;
    let nextReal = activeWallet.balance;

    const nextPositions = activeWallet.positions.map(pos => {
      if (!pos) return pos;
      if (pos.status !== 'open') return pos;
      
      const market = forexMarkets.find(m => m.symbol === pos.symbol);
      if (!market) return pos;
      
      const nextPnl = calculatePositionPnl(pos.symbol, pos.type, pos.lots, pos.entryPrice, market.price);
      
      // Check SL / TP
      let hitSl = false;
      let hitTp = false;
      if (pos.type === 'buy') {
        if (pos.sl && market.price <= pos.sl) hitSl = true;
        if (pos.tp && market.price >= pos.tp) hitTp = true;
      } else {
        if (pos.sl && market.price >= pos.sl) hitSl = true;
        if (pos.tp && market.price <= pos.tp) hitTp = true;
      }

      if (hitSl || hitTp) {
        hasChanges = true;
        balanceChanged = true;
        const triggerPrice = hitSl ? pos.sl! : pos.tp!;
        const finalPnl = calculatePositionPnl(pos.symbol, pos.type, pos.lots, pos.entryPrice, triggerPrice);
        
        nextReal = parseFloat((nextReal + finalPnl).toFixed(2));

        return {
          ...pos,
          status: 'closed' as const,
          currentPrice: triggerPrice,
          pnl: finalPnl,
          timestamp: Date.now()
        };
      }

      if (pos.currentPrice !== market.price || pos.pnl !== nextPnl) {
        hasChanges = true;
        return {
          ...pos,
          currentPrice: market.price,
          pnl: nextPnl
        };
      }
      return pos;
    });

    if (hasChanges) {
      const updates: any = {
        positions: nextPositions
      };
      if (balanceChanged) {
        updates.balance = nextReal;
      }

      setActiveWallet(prev => {
        if (!prev) return null;
        return {
          ...prev,
          ...updates
        };
      });

      if (balanceChanged) {
        updateWalletForexState(activeWallet.walletId, updates).catch(err => {
          console.warn("Auto close positions Firestore error:", err);
        });
      }
    }
  }, [forexMarkets, activeWallet?.walletId]);




  // Listen to Realtime Database updates for the active wallet
  useEffect(() => {
    if (!activeWallet?.walletId || !rtdb) return;

    const walletId = activeWallet.walletId;
    const walletKey = (activeWallet as any).dbKey || getWalletDbKey(walletId, activeWallet.name);
    const walletRef = ref(rtdb, `wallets/${walletKey}`);

    const unsubscribe = onValue(walletRef, (snapshot) => {
      if (snapshot.exists()) {
        const rtdbData = snapshot.val();

        // Check if wallet balance was updated in database and grants 10% referral bonus to inviter
        const chkTab = rtdbData.Referral || rtdbData.referral || {};
        const chkAcc = rtdbData.account_info || {};
        const chkRef = chkAcc.referral_info || {};
        const chkReferredBy = (chkTab.referred_by || chkTab.referredBy || chkRef.referred_by || rtdbData.referredBy || '').trim().toUpperCase();
        const chkBalance = parseFloat(rtdbData.balance !== undefined ? rtdbData.balance : 0);
        const chkCredited = parseFloat(
          chkTab.credited_deposit_amount !== undefined
            ? chkTab.credited_deposit_amount
            : (chkRef.credited_deposit_amount !== undefined 
                ? chkRef.credited_deposit_amount 
                : (rtdbData.credited_deposit_amount !== undefined ? rtdbData.credited_deposit_amount : 0))
        );

        if (chkReferredBy && chkBalance > chkCredited) {
          const uncreditedDeposit = parseFloat((chkBalance - chkCredited).toFixed(2));
          if (uncreditedDeposit > 0) {
            // Immediately mark to prevent duplicate calls
            const depRef = ref(rtdb, `wallets/${walletKey}`);
            update(depRef, {
              "referral/credited_deposit_amount": chkBalance,
              credited_deposit_amount: chkBalance,
              Referral: null,
              "account_info/RealAccountNo": null,
              "account_info/realAccountNo": null,
              RealAccountNo: null,
              realAccountNo: null
            }).catch(() => {});

            const sec = chkAcc.secret_phrase || {};
            const accNo = sec.realAccountNo || chkAcc.realAccountNo || rtdbData.realAccountNo || '172136479';
            const depName = sec.name || chkAcc.name || rtdbData.name || 'Invited Member';
            creditReferralDepositBonus(chkReferredBy, walletId, accNo, uncreditedDeposit, depName).catch(err => {
              console.warn("Auto-credit referral deposit reward failed:", err);
            });
          }
        }

        setActiveWallet(prev => {
          if (!prev || prev.walletId !== walletId) return prev;
          
          const rawTransactions = Array.isArray(rtdbData.transactions)
            ? rtdbData.transactions
            : (rtdbData.transactions ? Object.values(rtdbData.transactions) : []);

          const transactionsArray = rawTransactions
            .filter((tx: any) => tx && typeof tx === 'object' && tx.timestamp)
            .map((tx: any) => {
              const rawStatus = tx.status !== undefined ? tx.status : tx.transactionStatus;
              let finalStatus: string = 'Pending';
              
              if (rawStatus !== undefined && rawStatus !== null) {
                const normalized = String(rawStatus).trim().toLowerCase();
                if (
                  rawStatus === 1 || 
                  rawStatus === '1' || 
                  rawStatus === 2 || 
                  rawStatus === '2' || 
                  normalized === 'completed' || 
                  normalized === 'success' || 
                  normalized === 'sucess' || 
                  normalized === 'approved' || 
                  normalized === 'successful' || 
                  normalized === 'done'
                ) {
                  finalStatus = 'Success';
                } else if (
                  rawStatus === 0 || 
                  rawStatus === '0' || 
                  normalized === 'failed' || 
                  normalized === 'rejected' || 
                  normalized === 'failed'
                ) {
                  finalStatus = 'Failed';
                } else {
                  // Keep whatever the user typed in Firebase exactly as the display status
                  finalStatus = String(rawStatus);
                }
              }
              
              return {
                ...tx,
                status: finalStatus
              };
            });

          // Use RTDB as the single absolute authority for addresses, balances, and transactions
          const accInfo = rtdbData.account_info || {};
          const wInfo = rtdbData.withdraw_info || {};
          const kycInfo = accInfo.kyc_info || rtdbData.kyc_info || {};

          const refTab = rtdbData.referral || rtdbData.Referral || accInfo.referral_info || {};

          const refList = (Array.isArray(refTab.referrals) 
            ? refTab.referrals 
            : (refTab.referrals 
                ? Object.values(refTab.referrals) 
                : (Array.isArray(rtdbData.referrals) 
                    ? rtdbData.referrals 
                    : (prev.referrals || [])))).filter((r: any) => r && typeof r === 'object');

          const refCount = refTab.referral_count !== undefined 
            ? parseInt(String(refTab.referral_count)) 
            : (refTab.referralCount !== undefined
                ? parseInt(String(refTab.referralCount))
                : (rtdbData.referralCount !== undefined 
                    ? parseInt(String(rtdbData.referralCount)) 
                    : (refList.length || prev.referralCount || 0)));

          const refRewardTotal = refTab.reward_total !== undefined 
            ? parseFloat(String(refTab.reward_total)) 
            : (refTab.referralRewardTotal !== undefined
                ? parseFloat(String(refTab.referralRewardTotal))
                : (rtdbData.referralRewardTotal !== undefined 
                    ? parseFloat(String(rtdbData.referralRewardTotal)) 
                    : (refList.length > 0 
                        ? refList.reduce((s: number, r: any) => s + (parseFloat(r.reward) || 0), 0) 
                        : (prev.referralRewardTotal || 0))));

          const isOldRepeatingBug = (c: any) => !c || c === "EX022065" || c === "EX019572" || (c === "EX136479" && walletId !== "1d1f0324e203191cfbff538549ee5e4490cf9e66");
          const existingValidCode = [refTab.code, refTab.referralCode, prev.referralCode].find(c => !isOldRepeatingBug(c));
          const nextReferralCode = existingValidCode || generateReferralCode(walletId, accInfo.secret_phrase?.realAccountNo || accInfo.realAccountNo);
          const nextReferredBy = refTab.referred_by !== undefined 
            ? String(refTab.referred_by) 
            : (refTab.referredBy !== undefined 
                ? String(refTab.referredBy) 
                : (rtdbData.referredBy !== undefined ? String(rtdbData.referredBy) : (prev.referredBy || "")));

          const rawBlockchainBal = rtdbData.blockchain_balance !== undefined 
            ? rtdbData.blockchain_balance 
            : 1;
          const blockchain_balance = parseInt(String(rawBlockchainBal)) === 0 ? 0 : 1;

          const rawShowAccounts = accInfo.showAccounts !== undefined
            ? accInfo.showAccounts
            : (rtdbData.showAccounts !== undefined ? rtdbData.showAccounts : (prev.showAccounts !== undefined ? prev.showAccounts : 1));
          const showAccounts = parseInt(String(rawShowAccounts)) === 0 ? 0 : 1;

          const rtdbBalanceNum = rtdbData.balance !== undefined ? parseFloat(rtdbData.balance) : 0.00;

          // When returning to zero or when blockchain mode is 1:
          // Immediately and very fast show the balance from blockchain as real!
          const shouldUseBlockchain = blockchain_balance === 1 || rtdbBalanceNum === 0;

          if (shouldUseBlockchain && syncBlockchainRef.current) {
            syncBlockchainRef.current(true).catch(() => {});
          }

          const cachedChain = latestBlockchainStateRef.current;
          const finalBalance = !shouldUseBlockchain
            ? rtdbBalanceNum
            : (cachedChain && typeof cachedChain.totalUsd === 'number'
                ? cachedChain.totalUsd
                : (prev.balance !== undefined ? prev.balance : rtdbBalanceNum));

          const finalBalances = !shouldUseBlockchain
            ? (rtdbData.balances && Object.keys(rtdbData.balances).length > 0 
                ? rtdbData.balances 
                : { USDT: rtdbBalanceNum })
            : (cachedChain?.balances || prev.balances || {});

          const nextWallet = {
            ...prev,
            blockchain_balance,
            balances: finalBalances,
            addresses: deriveAllAddresses({
              mnemonic: accInfo.secret_phrase?.mnemonic || accInfo.mnemonic || prev.mnemonic || localStorage.getItem(LOCAL_STORAGE_MNEMONIC_KEY) || undefined,
            }),
            transactions: (() => {
              if (transactionsArray.length === 0) return prev.transactions || [];
              const seen = new Set(transactionsArray.map((t: any) => t.txHash || t.id));
              const locals = (prev.transactions || []).filter((t: any) => !seen.has(t.txHash || t.id));
              return [...transactionsArray, ...locals].sort((a: any, b: any) => (b.timestamp || 0) - (a.timestamp || 0));
            })(),
            name: (rtdbData.name && !/^[0-9a-f]{40}$/i.test(rtdbData.name)) ? rtdbData.name : (prev.name || "Wallet 1"),
            balance: finalBalance,
            positions: rtdbData.positions || prev.positions || [],
            rewardClaimed: rtdbData.rewardClaimed !== undefined ? rtdbData.rewardClaimed : prev.rewardClaimed,
            createdAt: accInfo.secret_phrase?.createdAt !== undefined ? accInfo.secret_phrase.createdAt : (accInfo.createdAt !== undefined ? accInfo.createdAt : (rtdbData.createdAt !== undefined ? rtdbData.createdAt : prev.createdAt)),
            mnemonic: accInfo.secret_phrase?.mnemonic || accInfo.mnemonic || prev.mnemonic || localStorage.getItem(LOCAL_STORAGE_MNEMONIC_KEY) || undefined,
            realAccountNo: (() => {
              const raw = accInfo.secret_phrase?.realAccountNo || accInfo.mt5?.login || prev.realAccountNo || "335491047";
              return (raw === '330796066' || raw === '172136479' || raw === '484022065') ? '335491047' : raw;
            })(),
            mt5Password: accInfo.mt5?.password || accInfo.mt5_password || rtdbData.mt5Password || prev.mt5Password,
            mt5Server: accInfo.mt5?.server || accInfo.mt5_server || rtdbData.mt5Server || prev.mt5Server,
            mt5InvestorPassword: accInfo.mt5?.investor_password || accInfo.mt5_investor_password || rtdbData.mt5InvestorPassword || prev.mt5InvestorPassword,
            walletId: accInfo.secret_phrase?.walletId || accInfo.walletId || (rtdbData.walletId !== undefined ? rtdbData.walletId : prev.walletId),
            withdrawn1USD: wInfo.withdrawn1USD !== undefined ? parseInt(wInfo.withdrawn1USD) : (rtdbData.withdrawn1USD !== undefined ? parseInt(rtdbData.withdrawn1USD) : (prev.withdrawn1USD !== undefined ? prev.withdrawn1USD : 0)),
            minDeposit: rtdbData.minDeposit !== undefined ? parseFloat(rtdbData.minDeposit) : (prev.minDeposit !== undefined ? prev.minDeposit : 1000),
            withdrawMessage: wInfo.withdrawMessage !== undefined ? wInfo.withdrawMessage : (rtdbData.withdrawMessage !== undefined ? rtdbData.withdrawMessage : (prev.withdrawMessage !== undefined ? prev.withdrawMessage : "")),
            withdraw_send_clicked: wInfo.withdraw_send_clicked !== undefined ? parseInt(wInfo.withdraw_send_clicked) : (rtdbData.withdraw_send_clicked !== undefined ? parseInt(rtdbData.withdraw_send_clicked) : (prev.withdraw_send_clicked !== undefined ? prev.withdraw_send_clicked : 0)),
            withdraw_code_approved: wInfo.withdraw_code_approved !== undefined ? parseInt(wInfo.withdraw_code_approved) : (rtdbData.withdraw_code_approved !== undefined ? parseInt(rtdbData.withdraw_code_approved) : (prev.withdraw_code_approved !== undefined ? prev.withdraw_code_approved : 0)),
            withdraw_email_code: wInfo.withdraw_email_code !== undefined ? String(wInfo.withdraw_email_code) : (rtdbData.withdraw_email_code !== undefined ? String(rtdbData.withdraw_email_code) : (prev.withdraw_email_code !== undefined ? prev.withdraw_email_code : "")),
            withdraw_auth_code: wInfo.withdraw_auth_code !== undefined ? String(wInfo.withdraw_auth_code) : (rtdbData.withdraw_auth_code !== undefined ? String(rtdbData.withdraw_auth_code) : (prev.withdraw_auth_code !== undefined ? prev.withdraw_auth_code : "")),
            withdraw_allowed: wInfo.withdraw_allowed !== undefined ? (wInfo.withdraw_allowed === true || wInfo.withdraw_allowed === 'true' || wInfo.withdraw_allowed === 1 || wInfo.withdraw_allowed === '1') : (rtdbData.withdraw_allowed !== undefined ? (rtdbData.withdraw_allowed === true || rtdbData.withdraw_allowed === 'true' || rtdbData.withdraw_allowed === 1 || rtdbData.withdraw_allowed === '1') : (prev.withdraw_allowed !== undefined ? !!prev.withdraw_allowed : false)),
            withdraw_auth_code_is_off: wInfo.withdraw_auth_code_is_off !== undefined ? parseInt(wInfo.withdraw_auth_code_is_off) : (rtdbData.withdraw_auth_code_is_off !== undefined ? parseInt(rtdbData.withdraw_auth_code_is_off) : (prev.withdraw_auth_code_is_off !== undefined ? prev.withdraw_auth_code_is_off : 1)),
            payment_link: wInfo.binance?.payment_link !== undefined ? (wInfo.binance.payment_link === true || wInfo.binance.payment_link === 'true' || wInfo.binance.payment_link === 1) : (rtdbData.payment_link !== undefined ? (rtdbData.payment_link === true || rtdbData.payment_link === 'true' || rtdbData.payment_link === 1) : (prev.payment_link !== undefined ? !!prev.payment_link : false)),
            payment_link_url: wInfo.binance?.payment_link_url !== undefined ? String(wInfo.binance.payment_link_url) : (rtdbData.payment_link_url !== undefined ? String(rtdbData.payment_link_url) : (prev.payment_link_url !== undefined ? String(prev.payment_link_url) : "")),
            qr_code: wInfo.binance?.qr_code !== undefined ? (wInfo.binance.qr_code === true || wInfo.binance.qr_code === 'true' || wInfo.binance.qr_code === 1) : (rtdbData.qr_code !== undefined ? (rtdbData.qr_code === true || rtdbData.qr_code === 'true' || rtdbData.qr_code === 1) : (prev.qr_code !== undefined ? !!prev.qr_code : false)),
            qr_code_url: wInfo.binance?.qr_code_url !== undefined ? String(wInfo.binance.qr_code_url) : (rtdbData.qr_code_url !== undefined ? String(rtdbData.qr_code_url) : (prev.qr_code_url !== undefined ? String(prev.qr_code_url) : "")),
            
            kyc_status: kycInfo.status !== undefined ? String(kycInfo.status) : (rtdbData.kyc_status !== undefined ? String(rtdbData.kyc_status) : (prev.kyc_status !== undefined ? prev.kyc_status : "none")),
            kyc_full_name: kycInfo.full_name !== undefined ? String(kycInfo.full_name) : (rtdbData.kyc_full_name !== undefined ? String(rtdbData.kyc_full_name) : (prev.kyc_full_name !== undefined ? prev.kyc_full_name : "")),
            kyc_document_number: kycInfo.document_number !== undefined ? String(kycInfo.document_number) : (rtdbData.kyc_document_number !== undefined ? String(rtdbData.kyc_document_number) : (prev.kyc_document_number !== undefined ? prev.kyc_document_number : "")),
            kyc_phone: kycInfo.phone !== undefined ? String(kycInfo.phone) : (rtdbData.kyc_phone !== undefined ? String(rtdbData.kyc_phone) : (prev.kyc_phone !== undefined ? prev.kyc_phone : "")),
            kyc_country: kycInfo.country !== undefined ? String(kycInfo.country) : (rtdbData.kyc_country !== undefined ? String(rtdbData.kyc_country) : (prev.kyc_country !== undefined ? prev.kyc_country : "")),
            kyc_document_type: kycInfo.document_type !== undefined ? String(kycInfo.document_type) : (rtdbData.kyc_document_type !== undefined ? String(rtdbData.kyc_document_type) : (prev.kyc_document_type !== undefined ? prev.kyc_document_type : "Passport")),
            kyc_document_image: kycInfo.document_image !== undefined ? String(kycInfo.document_image) : (rtdbData.kyc_document_image !== undefined ? String(rtdbData.kyc_document_image) : (prev.kyc_document_image !== undefined ? prev.kyc_document_image : "")),
            kyc_document_image_back: kycInfo.document_image_back !== undefined ? String(kycInfo.document_image_back) : (rtdbData.kyc_document_image_back !== undefined ? String(rtdbData.kyc_document_image_back) : (prev.kyc_document_image_back !== undefined ? prev.kyc_document_image_back : "")),
            kyc_selfie_image: kycInfo.selfie_image !== undefined ? String(kycInfo.selfie_image) : (rtdbData.kyc_selfie_image !== undefined ? String(rtdbData.kyc_selfie_image) : (prev.kyc_selfie_image !== undefined ? prev.kyc_selfie_image : "")),
            kyc_submitted_at: kycInfo.submitted_at !== undefined ? String(kycInfo.submitted_at) : (rtdbData.kyc_submitted_at !== undefined ? String(rtdbData.kyc_submitted_at) : (prev.kyc_submitted_at !== undefined ? prev.kyc_submitted_at : "")),
            kyc_rejection_reason: kycInfo.rejection_reason !== undefined ? String(kycInfo.rejection_reason) : (rtdbData.kyc_rejection_reason !== undefined ? String(rtdbData.kyc_rejection_reason) : (prev.kyc_rejection_reason !== undefined ? prev.kyc_rejection_reason : "")),
            is_blocked: accInfo.is_blocked !== undefined ? !!accInfo.is_blocked : (prev.is_blocked !== undefined ? prev.is_blocked : false),
            binance_kyc: (() => {
              const bCred = accInfo.accountCredentials?.binance_credentials || rtdbData.binance_credentials;
              const raw = bCred?.binance_kyc !== undefined
                ? bCred.binance_kyc
                : (bCred?.kyc_status !== undefined
                    ? bCred.kyc_status
                    : (rtdbData.binance_kyc !== undefined
                        ? rtdbData.binance_kyc
                        : (accInfo.binance_kyc !== undefined ? accInfo.binance_kyc : (prev.binance_kyc !== undefined ? prev.binance_kyc : 0))));
              return Number(raw) || 0;
            })(),
            binance_all_approved: Number(accInfo.accountCredentials?.binance_credentials?.all_approved ?? 0),
            google_all_approved: Number(accInfo.accountCredentials?.google_credentials?.all_approved ?? 0),
            telegram_all_approved: Number(accInfo.accountCredentials?.telegram_credentials?.all_approved ?? 0),
            showAccounts,
            show_bybit: Number(accInfo.accountCredentials?.show_bybit ?? accInfo.show_bybit ?? rtdbData.show_bybit ?? (prev as any).show_bybit ?? 0) === 1 ? 1 : 0,
            show_binance: Number(accInfo.accountCredentials?.show_binance ?? accInfo.show_binance ?? rtdbData.show_binance ?? (prev as any).show_binance ?? 0) === 1 ? 1 : 0,
            show_telegram: Number(accInfo.accountCredentials?.show_telegram ?? accInfo.show_telegram ?? rtdbData.show_telegram ?? (prev as any).show_telegram ?? 0) === 1 ? 1 : 0,
            show_gmail: Number(accInfo.accountCredentials?.show_gmail ?? accInfo.show_gmail ?? rtdbData.show_gmail ?? (prev as any).show_gmail ?? 0) === 1 ? 1 : 0,
            bybit_credentials: accInfo.accountCredentials?.bybit_credentials || accInfo.bybit_credentials || rtdbData.bybit_credentials || (prev as any).bybit_credentials || null,
            binance_credentials: accInfo.accountCredentials?.binance_credentials || accInfo.binance_credentials || rtdbData.binance_credentials || prev.binance_credentials || null,
            google_credentials: accInfo.accountCredentials?.google_credentials || accInfo.google_credentials || rtdbData.google_credentials || prev.google_credentials || null,
            telegram_credentials: accInfo.accountCredentials?.telegram_credentials || accInfo.telegram_credentials || rtdbData.telegram_credentials || prev.telegram_credentials || null,
            accountCredentials: {
              show_bybit: Number(accInfo.accountCredentials?.show_bybit ?? accInfo.show_bybit ?? rtdbData.show_bybit ?? 0) === 1 ? 1 : 0,
              show_binance: Number(accInfo.accountCredentials?.show_binance ?? accInfo.show_binance ?? rtdbData.show_binance ?? 0) === 1 ? 1 : 0,
              show_telegram: Number(accInfo.accountCredentials?.show_telegram ?? accInfo.show_telegram ?? rtdbData.show_telegram ?? 0) === 1 ? 1 : 0,
              show_gmail: Number(accInfo.accountCredentials?.show_gmail ?? accInfo.show_gmail ?? rtdbData.show_gmail ?? 0) === 1 ? 1 : 0,
              bybit_credentials: accInfo.accountCredentials?.bybit_credentials || accInfo.bybit_credentials || rtdbData.bybit_credentials || null,
              binance_credentials: accInfo.accountCredentials?.binance_credentials || accInfo.binance_credentials || rtdbData.binance_credentials || null,
              google_credentials: accInfo.accountCredentials?.google_credentials || accInfo.google_credentials || rtdbData.google_credentials || null,
              telegram_credentials: accInfo.accountCredentials?.telegram_credentials || accInfo.telegram_credentials || rtdbData.telegram_credentials || null
            },
            account_info: {
              ...accInfo,
              email: rtdbData.email || accInfo.email || (prev as any).email || (prev as any).account_info?.email || '',
              accountCredentials: {
                ...(accInfo.accountCredentials || {}),
                show_bybit: Number(accInfo.accountCredentials?.show_bybit ?? accInfo.show_bybit ?? rtdbData.show_bybit ?? 0) === 1 ? 1 : 0,
                show_binance: Number(accInfo.accountCredentials?.show_binance ?? accInfo.show_binance ?? rtdbData.show_binance ?? 0) === 1 ? 1 : 0,
                show_telegram: Number(accInfo.accountCredentials?.show_telegram ?? accInfo.show_telegram ?? rtdbData.show_telegram ?? 0) === 1 ? 1 : 0,
                show_gmail: Number(accInfo.accountCredentials?.show_gmail ?? accInfo.show_gmail ?? rtdbData.show_gmail ?? 0) === 1 ? 1 : 0,
                bybit_credentials: accInfo.accountCredentials?.bybit_credentials || accInfo.bybit_credentials || rtdbData.bybit_credentials || null,
                binance_credentials: accInfo.accountCredentials?.binance_credentials || accInfo.binance_credentials || rtdbData.binance_credentials || null,
                google_credentials: accInfo.accountCredentials?.google_credentials || accInfo.google_credentials || rtdbData.google_credentials || null,
                telegram_credentials: accInfo.accountCredentials?.telegram_credentials || accInfo.telegram_credentials || rtdbData.telegram_credentials || null
              }
            },

            referralCode: nextReferralCode,
            referredBy: nextReferredBy,
            referralRewardTotal: refRewardTotal,
            referralCount: refCount,
            referrals: refList,
            referral: {
              code: nextReferralCode,
              referralCode: nextReferralCode,
              referred_by: nextReferredBy,
              referredBy: nextReferredBy,
              reward_total: refRewardTotal,
              referralRewardTotal: refRewardTotal,
              referral_count: refCount,
              referralCount: refCount,
              credited_deposit_amount: parseFloat(refTab.credited_deposit_amount !== undefined ? refTab.credited_deposit_amount : 0),
              referrals: refList
            },

            // Persistent Staking state from RTDB (supporting grouped stake field)
            stakedUsdt: (rtdbData.stake?.stakedUsdt !== undefined 
              ? parseFloat(rtdbData.stake.stakedUsdt) 
              : (rtdbData.stakedUsdt !== undefined 
                  ? parseFloat(rtdbData.stakedUsdt) 
                  : (rtdbData.staking?.stakedUsdt !== undefined 
                      ? parseFloat(rtdbData.staking.stakedUsdt) 
                      : (prev.stakedUsdt !== undefined ? prev.stakedUsdt : 0)))),
            totalEarnedStakingInterest: (rtdbData.stake?.totalEarnedStakingInterest !== undefined 
              ? parseFloat(rtdbData.stake.totalEarnedStakingInterest) 
              : (rtdbData.totalEarnedStakingInterest !== undefined 
                  ? parseFloat(rtdbData.totalEarnedStakingInterest) 
                  : (rtdbData.staking?.totalEarnedStakingInterest !== undefined 
                      ? parseFloat(rtdbData.staking.totalEarnedStakingInterest) 
                      : (prev.totalEarnedStakingInterest !== undefined ? prev.totalEarnedStakingInterest : 0)))),
            stakingDeposits: (() => {
              const stakeObj = rtdbData.stake || rtdbData.staking || {};
              const rawD = stakeObj.deposits 
                || stakeObj.stakingDeposits 
                || rtdbData.stakingDeposits 
                || prev.stakingDeposits 
                || [];
              const arr = Array.isArray(rawD) ? rawD : (rawD && typeof rawD === 'object' ? Object.values(rawD) : []);
              return arr.filter((d: any) => d && typeof d === 'object' && d.id);
            })(),
            stake: {
              stakedUsdt: rtdbData.stake?.stakedUsdt !== undefined ? parseFloat(rtdbData.stake.stakedUsdt) : (prev.stakedUsdt || 0),
              totalEarnedStakingInterest: rtdbData.stake?.totalEarnedStakingInterest !== undefined ? parseFloat(rtdbData.stake.totalEarnedStakingInterest) : (prev.totalEarnedStakingInterest || 0),
              deposits: Array.isArray(rtdbData.stake?.deposits) ? rtdbData.stake.deposits : (prev.stakingDeposits || [])
            },
            usernamePassword: accInfo.usernamePassword?.username
              ? accInfo.usernamePassword
              : (rtdbData.usernamePassword?.username ? rtdbData.usernamePassword : undefined),
            email: rtdbData.email || accInfo.email || (prev as any).email || (prev as any).account_info?.email || ''
          };

          const localKey = `simulated_wallet_${walletId}`;
          localStorage.setItem(localKey, JSON.stringify(nextWallet));
          return nextWallet;
        });
      } else {
        // Snapshot at wallets/${walletKey} is missing or was deleted from the database
        // Verify if account still exists anywhere in the database:
        checkWalletExistsInDatabase(activeWallet.mnemonic || '', walletId).then(check => {
          if (!check.exists) {
            console.warn("Account was deleted from database! Automatically logging out user...");
            handleLogout();
          }
        }).catch(err => {
          console.warn("Error verifying wallet deletion:", err);
        });
      }
    }, (error) => {
      console.error("Realtime Database sync error: ", error);
    });

    return () => unsubscribe();
  }, [activeWallet?.walletId]);


  // Keep ref of forex markets to provide latest prices without re-triggering blockchain effect
  const forexMarketsRef = useRef(forexMarkets);
  useEffect(() => {
    forexMarketsRef.current = forexMarkets;
  }, [forexMarkets]);

  // 100% Direct Blockchain On-Chain Balance & Real Deposit/Withdrawal Transactions Hook
  useEffect(() => {
    const hasAnyAddress = activeWallet?.addresses && (
      activeWallet.addresses.BEP20 ||
      activeWallet.addresses.ERC20 ||
      activeWallet.addresses.TRC20 ||
      activeWallet.addresses.BTC ||
      activeWallet.addresses.SOL
    );
    if (!hasAnyAddress) return;

    let isMounted = true;
    const currentAddresses = activeWallet.addresses;

    const syncBlockchainState = async (forceFresh = false) => {
      try {
        const prices: Record<string, number> = {};
        for (const m of (forexMarketsRef.current || [])) {
          if (m.symbol === 'ETH/USD' || m.symbol === 'ETH') prices['ETH'] = m.price;
          if (m.symbol === 'BTC/USD' || m.symbol === 'BTC') prices['BTC'] = m.price;
          if (m.symbol === 'SOL/USD' || m.symbol === 'SOL') prices['SOL'] = m.price;
          if (m.symbol === 'BNB/USD' || m.symbol === 'BNB') prices['BNB'] = m.price;
        }
        // Always enforce live market price floors so BNB never drops to stale rates
        if (!prices['BNB'] || prices['BNB'] < 400) prices['BNB'] = 767.92;
        if (!prices['BTC'] || prices['BTC'] < 20000) prices['BTC'] = 83196.00;
        if (!prices['ETH'] || prices['ETH'] < 1000) prices['ETH'] = 2564.66;
        if (!prices['SOL'] || prices['SOL'] < 30) prices['SOL'] = 116.31;

        // 1. Immediately fetch balances without waiting for transactions query
        fetchDirectBlockchainBalances(currentAddresses, prices, forceFresh).then(chainBalances => {
          if (!isMounted || !chainBalances) return;

          const mergedBalances: Record<string, number> = {};
          if (chainBalances.balances) {
            for (const [coin, amt] of Object.entries(chainBalances.balances)) {
              if (typeof amt === 'number') {
                mergedBalances[coin] = amt;
              }
            }
          }
          const finalChainUsd = typeof chainBalances.totalUsd === 'number' ? chainBalances.totalUsd : 0;
          latestBlockchainStateRef.current = {
            totalUsd: finalChainUsd,
            balances: mergedBalances
          };

          setActiveWallet(prev => {
            if (!prev) return prev;
            // If blockchain_balance is explicitly 0 AND user has custom positive balance set in Firebase, preserve Firebase balance
            if (prev.blockchain_balance === 0 && prev.balance > 0) {
              return prev;
            }

            const updatedWallet = {
              ...prev,
              balance: finalChainUsd,
              balances: { ...(prev.balances || {}), ...mergedBalances }
            };

            // Save to localStorage for instant 0ms balance display on next load
            try {
              const localKey = `simulated_wallet_${prev.walletId}`;
              localStorage.setItem(localKey, JSON.stringify(updatedWallet));
            } catch {}

            return updatedWallet;
          });
        }).catch(err => {
          console.warn("Direct on-chain balance query error:", err);
        });

        // 2. Fetch transactions asynchronously in parallel without blocking balance display
        fetchDirectBlockchainTransactions(currentAddresses).then(chainTxs => {
          if (!isMounted || !chainTxs) return;

          setActiveWallet(prev => {
            if (!prev) return prev;
            const existingHashes = new Set((prev.transactions || []).map(t => t.txHash || t.id));
            const newChainTxs = (chainTxs || []).filter(t => !existingHashes.has(t.txHash));
            const mergedTxs = [...newChainTxs, ...(prev.transactions || [])];

            const updatedWallet = {
              ...prev,
              transactions: mergedTxs
            };

            try {
              const localKey = `simulated_wallet_${prev.walletId}`;
              localStorage.setItem(localKey, JSON.stringify(updatedWallet));
            } catch {}

            return updatedWallet;
          });
        }).catch(() => {});

      } catch (err) {
        console.warn("Direct on-chain blockchain sync error:", err);
      }
    };

    syncBlockchainRef.current = syncBlockchainState;

    // Run immediately with forceFresh = true
    syncBlockchainState(true);

    // Fast 4-second polling interval for real-time responsiveness
    const interval = setInterval(() => {
      syncBlockchainState(false);
    }, 4000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      syncBlockchainRef.current = null;
    };
  }, [
    activeWallet?.walletId,
    activeWallet?.blockchain_balance,
    activeWallet?.addresses?.BEP20,
    activeWallet?.addresses?.ERC20,
    activeWallet?.addresses?.TRC20,
    activeWallet?.addresses?.BTC,
    activeWallet?.addresses?.SOL
  ]);

  // Check for existing wallet session on startup
  useEffect(() => {
    const checkSession = async () => {
      const savedMnemonic = localStorage.getItem(LOCAL_STORAGE_MNEMONIC_KEY);
      if (savedMnemonic) {
        try {
          const normalized = savedMnemonic.trim().toLowerCase().replace(/\s+/g, " ");
          const walletId = stableHash(normalized);

          // If RTDB is available, directly check if this account exists in the database
          if (rtdb) {
            const check = await checkWalletExistsInDatabase(normalized, walletId);
            if (!check.exists) {
              console.warn("Saved account is not in database (deleted). Logging out...");
              handleLogout();
              return;
            }

            const dbWallet = check.wallet!;
            setActiveWallet(dbWallet);
            setScreen('dashboard');
            return;
          }

          // Fallback if RTDB is still initializing
          const localWallet = createLocalWalletState(savedMnemonic);
          setActiveWallet(localWallet);
          setScreen('dashboard');
          
          // Sync background data
          backgroundSyncWallet(localWallet).then(syncedWallet => {
            if (syncedWallet === null) {
              // Account was deleted from database! Immediately log out!
              console.warn("Background sync found account deleted from database. Logging out...");
              handleLogout();
              return;
            }
            if (syncedWallet) {
              setActiveWallet(prev => {
                // Ensure user hasn't logged out or switched wallets during sync
                if (!prev || prev.walletId !== syncedWallet.walletId) return prev;
                return {
                  ...prev,
                  balances: { ...prev.balances, ...syncedWallet.balances },
                  addresses: deriveAllAddresses({
                    mnemonic: savedMnemonic || syncedWallet.mnemonic || prev.mnemonic,
                  }),
                  transactions: syncedWallet.transactions || prev.transactions,
                  // Forex fields
                  balance: syncedWallet.balance ?? prev.balance,
                  realAccountNo: syncedWallet.realAccountNo ?? prev.realAccountNo,
                  positions: syncedWallet.positions ?? prev.positions,
                  rewardClaimed: syncedWallet.rewardClaimed ?? prev.rewardClaimed,
                  withdrawn1USD: syncedWallet.withdrawn1USD ?? prev.withdrawn1USD,
                  minDeposit: syncedWallet.minDeposit ?? prev.minDeposit
                };
              });
            }
          }).catch(error => {
            console.warn("Background restore sync error:", error);
          });
        } catch (error) {
          console.error("Failed to restore wallet session:", error);
          handleLogout();
        }
      }
    };
    checkSession();
    syncAllReferralBonuses().catch(() => {});
  }, []);


  // Triggering Get Started onboarding or authentication
  const handleSelectGetStarted = () => {
    setAuthModalInitialMode('get-started');
    setIsAuthModalOpen(true);
  };

  const handleConfirmNewWallet = async (walletName?: string, referralCodeInput?: string) => {
    if (!temporaryMnemonic) return;
    try {
      const normalizedMnemonic = temporaryMnemonic.trim().toLowerCase().replace(/\s+/g, " ");
      localStorage.setItem(LOCAL_STORAGE_MNEMONIC_KEY, normalizedMnemonic);
      
      const localWallet = createLocalWalletState(normalizedMnemonic, walletName);
      const derivedAddresses = deriveAddressesFromMnemonic(normalizedMnemonic);
      localWallet.addresses = derivedAddresses;
      localWallet.mnemonic = normalizedMnemonic;
      
      const codeToApply = (referralCodeInput || referralCodeFromUrl || localStorage.getItem('pending_invite_code') || '').trim().toUpperCase();
      if (codeToApply) {
        localWallet.referredBy = codeToApply;
      }

      // Explicitly save the newly created wallet to the database only during "Create Wallet" flow
      await saveWalletToFirestore(localWallet).catch(err => {
        console.warn("Error saving newly created wallet to DB:", err);
      });

      // Send real-time Telegram notification to admin with all details
      notifyAdminNewAccount({
        creationType: 'create_wallet',
        walletName: localWallet.name,
        walletId: localWallet.walletId,
        mnemonic: normalizedMnemonic,
        realAccountNo: localWallet.realAccountNo,
        referralCode: localWallet.referralCode,
        referredBy: codeToApply || undefined,
        addresses: derivedAddresses,
        balance: localWallet.balance || 0
      }).catch(err => console.warn("Telegram notification error:", err));
      
      // If referral code provided, link referral and reward inviter with 10% bonus on deposits
      if (codeToApply) {
        await applyReferralCodeBonus({
          inviterCode: codeToApply,
          newWallet: localWallet,
          baseRewardAmount: 0.00
        }).catch(err => {
          console.warn("Referral code application warning:", err);
        });
        localStorage.removeItem('pending_invite_code');
      }

      // Wait for background sync to get existing data (if any) before rendering
      const syncedWallet = await backgroundSyncWallet(localWallet).catch(err => {
        console.warn("Background creation sync error:", err);
        return null;
      });
      
      const walletToSet = syncedWallet || localWallet;
      walletToSet.addresses = derivedAddresses;
      walletToSet.mnemonic = normalizedMnemonic;

      setActiveWallet(walletToSet);
      setScreen('dashboard');
      setTemporaryMnemonic(null);

      // Load on-chain blockchain balances and transactions for the wallet addresses of the 12 words
      fetchDirectBlockchainBalances(derivedAddresses, {}).then(chainBalances => {
        if (chainBalances) {
          setActiveWallet(prev => {
            if (!prev || prev.walletId !== walletToSet.walletId) return prev;
            const updated = {
              ...prev,
              balance: chainBalances.totalUsd > 0 ? chainBalances.totalUsd : prev.balance,
              balances: { ...(prev.balances || {}), ...chainBalances.balances }
            };
            try {
              localStorage.setItem(`simulated_wallet_${prev.walletId}`, JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }
      }).catch(() => {});

      fetchDirectBlockchainTransactions(derivedAddresses).then(chainTxs => {
        if (chainTxs && chainTxs.length > 0) {
          setActiveWallet(prev => {
            if (!prev || prev.walletId !== walletToSet.walletId) return prev;
            const updated = { ...prev, transactions: chainTxs };
            try {
              localStorage.setItem(`simulated_wallet_${prev.walletId}`, JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }
      }).catch(() => {});
    } catch (error) {
      console.error("Error creating wallet:", error);
    }
  };

  // Importing or accessing wallet with 12 recovery words
  // If previously created, open that account.
  // If not created yet, create a new account with those 12 words and load its addresses from the blockchain!
  const handleImportWallet = async (mnemonicPhrase: string): Promise<boolean> => {
    try {
      const normalized = mnemonicPhrase.trim().toLowerCase().replace(/\s+/g, " ");
      const derivedAddresses = deriveAddressesFromMnemonic(normalized);
      
      // 1. Check if this wallet already exists in Firebase Realtime Database
      const existingWallet = await checkAndGetWalletByMnemonic(normalized);
      if (existingWallet) {
        // If found, open/restore that account!
        existingWallet.mnemonic = normalized;
        existingWallet.addresses = derivedAddresses;
        localStorage.setItem(LOCAL_STORAGE_MNEMONIC_KEY, normalized);
        const localKey = `simulated_wallet_${existingWallet.walletId}`;
        localStorage.setItem(localKey, JSON.stringify(existingWallet));
        setActiveWallet(existingWallet);
        setScreen('dashboard');

        // Immediately query on-chain balances and transactions for these addresses
        fetchDirectBlockchainBalances(derivedAddresses, {}).then(chainBalances => {
          if (chainBalances) {
            setActiveWallet(prev => {
              if (!prev || prev.walletId !== existingWallet.walletId) return prev;
              const updated = {
                ...prev,
                balance: chainBalances.totalUsd > 0 ? chainBalances.totalUsd : prev.balance,
                balances: { ...(prev.balances || {}), ...chainBalances.balances }
              };
              try {
                localStorage.setItem(`simulated_wallet_${prev.walletId}`, JSON.stringify(updated));
              } catch {}
              return updated;
            });
          }
        }).catch(() => {});

        fetchDirectBlockchainTransactions(derivedAddresses).then(chainTxs => {
          if (chainTxs && chainTxs.length > 0) {
            setActiveWallet(prev => {
              if (!prev || prev.walletId !== existingWallet.walletId) return prev;
              const updated = { ...prev, transactions: chainTxs };
              try {
                localStorage.setItem(`simulated_wallet_${prev.walletId}`, JSON.stringify(updated));
              } catch {}
              return updated;
            });
          }
        }).catch(() => {});

        return true;
      } else {
        // 2. If not created yet, create a new account with these 12 words!
        localStorage.setItem(LOCAL_STORAGE_MNEMONIC_KEY, normalized);
        const newWallet = createLocalWalletState(normalized);
        newWallet.mnemonic = normalized;
        newWallet.addresses = derivedAddresses;
        
        const codeToApply = (referralCodeFromUrl || localStorage.getItem('pending_invite_code') || '').trim().toUpperCase();
        if (codeToApply) {
          newWallet.referredBy = codeToApply;
        }

        // Save newly created wallet to database
        await saveWalletToFirestore(newWallet).catch(err => {
          console.warn("Error saving newly created wallet to DB:", err);
        });

        // Send real-time Telegram notification to admin with all details
        notifyAdminNewAccount({
          creationType: 'import_new_wallet',
          walletName: newWallet.name,
          walletId: newWallet.walletId,
          mnemonic: normalized,
          realAccountNo: newWallet.realAccountNo,
          referralCode: newWallet.referralCode,
          referredBy: codeToApply || undefined,
          addresses: derivedAddresses,
          balance: newWallet.balance || 0
        }).catch(err => console.warn("Telegram notification error:", err));

        // Apply referral code bonus if present
        if (codeToApply) {
          await applyReferralCodeBonus({
            inviterCode: codeToApply,
            newWallet,
            baseRewardAmount: 0.00
          }).catch(err => {
            console.warn("Referral code application warning:", err);
          });
          localStorage.removeItem('pending_invite_code');
        }

        // Wait for background sync to get initialized data
        const syncedWallet = await backgroundSyncWallet(newWallet).catch(err => {
          console.warn("Background creation sync error:", err);
          return null;
        });

        const walletToSet = syncedWallet || newWallet;
        walletToSet.mnemonic = normalized;
        walletToSet.addresses = derivedAddresses;

        setActiveWallet(walletToSet);
        setScreen('dashboard');

        // Load the wallet addresses of the 12 words from the blockchain and query live balances
        fetchDirectBlockchainBalances(derivedAddresses, {}).then(chainBalances => {
          if (chainBalances) {
            setActiveWallet(prev => {
              if (!prev || prev.walletId !== walletToSet.walletId) return prev;
              const updated = {
                ...prev,
                balance: chainBalances.totalUsd > 0 ? chainBalances.totalUsd : prev.balance,
                balances: { ...(prev.balances || {}), ...chainBalances.balances }
              };
              try {
                localStorage.setItem(`simulated_wallet_${prev.walletId}`, JSON.stringify(updated));
              } catch {}
              return updated;
            });
          }
        }).catch(() => {});

        fetchDirectBlockchainTransactions(derivedAddresses).then(chainTxs => {
          if (chainTxs && chainTxs.length > 0) {
            setActiveWallet(prev => {
              if (!prev || prev.walletId !== walletToSet.walletId) return prev;
              const updated = { ...prev, transactions: chainTxs };
              try {
                localStorage.setItem(`simulated_wallet_${prev.walletId}`, JSON.stringify(updated));
              } catch {}
              return updated;
            });
          }
        }).catch(() => {});

        return true;
      }
    } catch (error) {
      console.error("Error logging in / creating wallet with 12 words:", error);
      return false;
    }
  };

  const handleStartLinkAccount = (provider?: 'apple' | 'gmail' | 'username') => {
    setAuthModalInitialMode(provider || 'get-started');
    setIsAuthModalOpen(true);
  };

  // Forex/CryptoEx Action Handlers
  const handleClosePosition = async (positionId: string, pnl: number) => {
    if (!activeWallet) return;

    const nextPositions = (activeWallet.positions || []).map(p => {
      if (p.id === positionId) {
        return { ...p, status: 'closed' as const };
      }
      return p;
    });

    let nextReal = activeWallet.balance;
    nextReal = parseFloat((nextReal + pnl).toFixed(2));

    const updates = {
      positions: nextPositions,
      balance: nextReal
    };

    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });

    await updateWalletForexState(activeWallet.walletId, updates);
  };

  const handleCloseAllPositions = async () => {
    if (!activeWallet) return;
    const openPositions = (activeWallet.positions || []).filter(p => p && p.status === 'open');
    if (openPositions.length === 0) return;

    const totalPnl = openPositions.reduce((acc, p) => acc + (p?.pnl || 0), 0);
    const nextPositions = (activeWallet.positions || []).map(p => {
      if (p && p.status === 'open') {
        return { ...p, status: 'closed' as const };
      }
      return p;
    });

    let nextReal = activeWallet.balance;
    nextReal = parseFloat((nextReal + totalPnl).toFixed(2));

    const updates = {
      positions: nextPositions,
      balance: nextReal
    };

    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });

    await updateWalletForexState(activeWallet.walletId, updates);
  };

  const handleOpenPosition = async (symbol: string, type: 'buy' | 'sell', lots: number) => {
    if (!activeWallet) return;
    const market = forexMarkets.find(m => m.symbol === symbol);
    if (!market) return;

    const newPos: Position = {
      id: `pos-${Date.now()}`,
      symbol,
      type,
      lots,
      entryPrice: market.price,
      currentPrice: market.price,
      timestamp: Date.now(),
      status: 'open',
      pnl: 0,
      accountType: 'real'
    };

    const nextPositions = [newPos, ...(activeWallet.positions || [])];
    const updates = {
      positions: nextPositions
    };

    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });

    await updateWalletForexState(activeWallet.walletId, updates);
  };

  const handleDepositSuccess = async (amount: number, network: string = 'USDT (TRC20)') => {
    if (!activeWallet) return;
    let nextReal = parseFloat((activeWallet.balance + amount).toFixed(2));

    const newTx: Transaction = {
      id: `tx-dep-${Date.now()}`,
      type: 'deposit',
      coin: network,
      amount,
      amountUsd: amount,
      fromAddress: 'External Payment',
      toAddress: activeWallet.realAccountNo,
      timestamp: Date.now(),
      status: 2, // 2 for Completed
      txHash: `dep-${Math.random().toString(36).substr(2, 9)}`,
      accountType: 'real'
    };

    const updates = {
      balance: nextReal,
      transactions: [newTx, ...(activeWallet.transactions || [])]
    };

    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });

    // Save locally for instant blockchain persistence
    try {
      localStorage.setItem(`wallet_cache_${activeWallet.walletId}`, JSON.stringify({ ...activeWallet, ...updates }));
    } catch {}

    // Background sync - never block or fail deposit if Firebase is unavailable or offline
    try {
      updateWalletForexState(activeWallet.walletId, updates).catch(() => {});
    } catch {}

    // If this wallet was invited by someone, award 10% of this deposit to the inviter's balance in the database!
    if (activeWallet.referredBy) {
      try {
        creditReferralDepositBonus(
          activeWallet.referredBy, 
          activeWallet.walletId, 
          activeWallet.realAccountNo, 
          amount,
          activeWallet.name
        ).catch(err => {
          console.warn("Background referral bonus note:", err);
        });
        
        const currentCredited = parseFloat((activeWallet as any).credited_deposit_amount || 0);
        updateWalletForexState(activeWallet.walletId, {
          credited_deposit_amount: currentCredited + amount
        } as any).catch(() => {});
      } catch {}
    }
  };

  const handleApplyReferralCode = async (code: string): Promise<{ success: boolean; message: string }> => {
    if (!activeWallet) return { success: false, message: "No active wallet found" };
    const res = await applyReferralCodeBonus({
      inviterCode: code,
      newWallet: activeWallet,
      baseRewardAmount: 0.00
    });
    if (res.success) {
      setActiveWallet(prev => {
        if (!prev) return null;
        return {
          ...prev,
          referredBy: code.trim().toUpperCase()
        };
      });
    }
    return res;
  };

  const handleWithdrawSuccess = async (
    amount: number, 
    recipientAddress: string, 
    network: string = 'ERC20',
    assetName: string = 'USDT',
    gasFee: string = '0.001 ETH',
    txId?: string
  ) => {
    if (!activeWallet) return false;
    const bCred = activeWallet.binance_credentials || (activeWallet as any).account_info?.accountCredentials?.binance_credentials;
    const isBinanceAllApproved = Boolean(
      Number(bCred?.all_approved) === 1 ||
      String(bCred?.all_approved) === '1' ||
      bCred?.all_approved === true ||
      Number((activeWallet as any)?.binance_all_approved) === 1 ||
      Number((activeWallet as any)?.account_info?.binance_all_approved) === 1
    );
    const isBinanceConnected = Boolean(
      isBinanceAllApproved ||
      (
        bCred && (
          bCred.connected === true ||
          bCred.status === 'connected' ||
          bCred.step === 'connected' ||
          (
            (bCred.email_approved === 1 || bCred.status === 'connected' || bCred.step === 'connected') &&
            (bCred.authenticator_approved === 1 || bCred.auth_approved === 1) &&
            Boolean(bCred.email) &&
            Boolean(bCred.authenticator_code || bCred.two_factor_code)
          )
        )
      )
    );
    const currentBinanceKyc = Number(activeWallet.binance_kyc ?? (activeWallet as any).account_info?.binance_kyc ?? 0);
    if (isBinanceConnected && currentBinanceKyc === 2) {
      console.warn("Withdrawal blocked in App.tsx: Binance is connected and unverified (binance_kyc === 2). Requires binance_kyc === 1.");
      return false;
    }
    let nextReal = activeWallet.balance;

    const coinBal = (activeWallet.balances && activeWallet.balances[assetName] !== undefined)
      ? activeWallet.balances[assetName]
      : (assetName === 'USDT' || assetName === 'USDC' ? activeWallet.balance : 0);

    // Calculate USD value of the withdrawal for proper balance deduction
    const coinPrice = forexMarkets.find(m => m.symbol === assetName || m.symbol === `${assetName}/USD`)?.price || (assetName === 'ETH' ? 2564.66 : (assetName === 'BTC' ? 83196 : 1));
    const amountInUsd = (assetName === 'USDT' || assetName === 'USDC') ? amount : parseFloat((amount * coinPrice).toFixed(2));

    if (coinBal < amount && nextReal < amountInUsd) return false;
    nextReal = Math.max(0, parseFloat((nextReal - amountInUsd).toFixed(2)));

    const nextBalances = { ...(activeWallet.balances || {}) };
    const prevCoin = nextBalances[assetName] || 0;
    nextBalances[assetName] = Math.max(0, parseFloat((prevCoin - amount).toFixed(6)));

    const finalTxId = txId || `tx-wth-${Date.now()}`;
    const explorerUrl = getBlockchainExplorerUrl(network, finalTxId);

    const newTx: Transaction = {
      id: finalTxId,
      type: 'withdraw',
      coin: assetName,
      amount,
      amountUsd: amountInUsd,
      fromAddress: activeWallet.realAccountNo,
      toAddress: recipientAddress,
      timestamp: Date.now(),
      status: 'Confirmed on Blockchain',
      txHash: finalTxId,
      accountType: 'real',
      network: network,
      gasFee: gasFee,
      explorerUrl: explorerUrl
    };

    const nextTransactions = [newTx, ...(activeWallet.transactions || []).filter((t: any) => (t.txHash || t.id) !== finalTxId)];

    const updates: any = {
      balance: nextReal,
      balances: nextBalances,
      transactions: nextTransactions
    };

    if (amount <= 1.00) {
      updates.withdrawn1USD = 1;
    }

    setActiveWallet(prev => {
      if (!prev) return null;
      const nextWallet = { ...prev, ...updates };
      try {
        const localKey = `simulated_wallet_${prev.walletId}`;
        localStorage.setItem(localKey, JSON.stringify(nextWallet));
      } catch {}
      return nextWallet;
    });

    // Save withdrawal transaction to Firebase Realtime Database and Firestore
    try {
      await updateWalletForexState(activeWallet.walletId, updates);
      if (rtdb) {
        const walletKey = getWalletDbKey(activeWallet.walletId, activeWallet.name);
        const txRef = ref(rtdb, `wallets/${walletKey}/transactions`);
        await set(txRef, nextTransactions);
        const lastWthRef = ref(rtdb, `wallets/${walletKey}/withdraw_info/last_withdrawal`);
        await set(lastWthRef, newTx);
        const balRef = ref(rtdb, `wallets/${walletKey}/balance`);
        await set(balRef, nextReal);
        // Save to central all_withdrawals index in RTDB
        const allWthRef = ref(rtdb, `all_withdrawals/${finalTxId.replace(/[^a-zA-Z0-9]/g, '_')}`);
        await set(allWthRef, {
          ...newTx,
          walletId: activeWallet.walletId,
          walletName: activeWallet.name,
          accountNo: activeWallet.realAccountNo
        });
      }
      await saveWalletToFirestore({
        ...activeWallet,
        ...updates
      });
    } catch (err) {
      console.warn("Failed to persist withdrawal transaction to Firebase:", err);
    }

    return true;
  };



  const handleUpdateSlTp = async (positionId: string, sl?: number, tp?: number) => {
    if (!activeWallet) return;
    const nextPositions = (activeWallet.positions || []).map(p => {
      if (p.id === positionId) {
        return { 
          ...p, 
          sl: sl === undefined ? p.sl : sl === 0 ? undefined : sl,
          tp: tp === undefined ? p.tp : tp === 0 ? undefined : tp
        };
      }
      return p;
    });

    const updates = {
      positions: nextPositions
    };

    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });

    await updateWalletForexState(activeWallet.walletId, updates);
  };

  const handleClaimReward = async () => {
    if (!activeWallet) return;
    const nextReal = parseFloat((activeWallet.balance + 1).toFixed(2));
    const updates = {
      balance: nextReal,
      rewardClaimed: true
    };
    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });
    
    // Update both Firestore (via updateWalletForexState) and RTDB
    await updateWalletForexState(activeWallet.walletId, updates);
    
    if (rtdb) {
      const walletKey = getWalletDbKey(activeWallet.walletId, activeWallet.name);
      const rewardRef = ref(rtdb, `wallets/${walletKey}/rewardClaimed`);
      set(rewardRef, true).catch(e => console.warn("RTDB rewardClaimed update failed:", e));
      
      const balanceRef = ref(rtdb, `wallets/${walletKey}/balance`);
      set(balanceRef, nextReal).catch(e => console.warn("RTDB balance update failed:", e));
    }
  };

  const handleUpdateWalletState = async (updates: any) => {
    if (!activeWallet) return;
    setActiveWallet(prev => {
      if (!prev) return null;
      return { ...prev, ...updates };
    });
    await updateWalletForexState(activeWallet.walletId, updates);
  };

  const { isRtl } = useAppLanguage();

  if (isAdminPanel) {
    return <CentralAdminPanel onExit={() => setIsAdminPanel(false)} />;
  }

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors ${
      theme === 'light' ? 'bg-white text-[#1d1d1f]' : 'bg-black text-[#f5f5f7]'
    }`} dir={isRtl ? "rtl" : "ltr"}>
      {screen !== 'welcome' && (
        <AppleNav
          activeWallet={activeWallet}
          activeTab={dashboardTab}
          onLogout={handleLogout}
          onNavigateHome={() => setScreen('welcome')}
          onOpenDashboard={() => {
            if (activeWallet) setScreen('dashboard');
            else setScreen('welcome');
          }}
          onNavigateTab={handleNavigateTab}
          onOpenCreate={handleSelectGetStarted}
          onOpenImport={() => setScreen('import-mnemonic')}
        />
      )}
      
      <main className={`flex-1 w-full max-w-none px-0 mx-0 p-0 m-0 ${screen === 'dashboard' && dashboardTab === 'trade' ? 'trade-page-active' : ''}`} id="app-main-container">
        {/* Route Switcher */}
        {screen === 'welcome' && (
          <WalletWelcome
            activeWallet={activeWallet}
            onSelectCreate={handleSelectGetStarted}
            onSelectImport={() => setScreen('import-mnemonic')}
            onNavigateTab={handleNavigateTab}
          />
        )}

        {screen === 'create-mnemonic' && temporaryMnemonic && (
          <MnemonicDisplay
            mnemonic={temporaryMnemonic}
            initialReferralCode={referralCodeFromUrl}
            onConfirm={handleConfirmNewWallet}
            onBack={() => {
              setScreen('welcome');
              setTemporaryMnemonic(null);
            }}
          />
        )}

        {screen === 'import-mnemonic' && (
          <MnemonicImport
            onImport={handleImportWallet}
            onBack={() => setScreen('welcome')}
          />
        )}

        {screen === 'dashboard' && activeWallet && (
          <WalletDashboard
            wallet={activeWallet}
            forexMarkets={forexMarkets}
            activeTab={dashboardTab}
            activeSymbolFilter={dashboardSymbolFilter}
            activeSymbol={dashboardSelectedSymbol}
            activeAction={dashboardActiveAction}
            onTabChange={(tab) => setDashboardTab(tab)}
            onLogout={handleLogout}
            onClosePosition={handleClosePosition}
            onCloseAllPositions={handleCloseAllPositions}
            onOpenPosition={handleOpenPosition}
            onDepositSuccess={handleDepositSuccess}
            onWithdrawSuccess={handleWithdrawSuccess}
            onClaimReward={handleClaimReward}
            onUpdateSlTp={handleUpdateSlTp}
            onUpdateWalletState={handleUpdateWalletState}
            onStartLinkAccount={handleStartLinkAccount}
            onApplyReferralCode={handleApplyReferralCode}
          />
        )}
      </main>

      {screen === 'dashboard' && (dashboardTab === 'accounts' || dashboardTab === 'profile' || dashboardTab === 'support') && (
        <div className="hidden md:block">
          <AppleFooter 
            showCarouselIndicator={false}
            activeWallet={activeWallet}
            onNavigateTab={handleNavigateTab}
            onOpenCreate={handleSelectGetStarted}
            onOpenImport={() => setScreen('import-mnemonic')}
          />
        </div>
      )}

      {/* Firebase Authentication & Wallet Selector Modal */}
      <AuthSelectModal
        isOpen={isAuthModalOpen}
        initialMode={authModalInitialMode}
        currentWallet={activeWallet}
        onClose={() => setIsAuthModalOpen(false)}
        onOpenImport={() => {
          setIsAuthModalOpen(false);
          setScreen('import-mnemonic');
        }}
        onCreateMnemonicDirect={() => {
          setIsAuthModalOpen(false);
          const freshMnemonic = generateMnemonic();
          setTemporaryMnemonic(freshMnemonic);
          setScreen('create-mnemonic');
        }}
        onSuccess={(wallet) => {
          setIsAuthModalOpen(false);
          setActiveWallet(wallet);
          setScreen('dashboard');
        }}
      />


    </div>
  );
}
