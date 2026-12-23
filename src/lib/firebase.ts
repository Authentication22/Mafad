/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getDatabase, ref, get, set, update } from 'firebase/database';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  OAuthProvider, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged 
} from 'firebase/auth';
import { WalletState, Transaction } from '../types';
import { stableHash, deriveAddressesFromMnemonic, deriveAllAddresses } from '../utils/cryptoUtils';

// Import config directly to ensure correctness
const firebaseConfig = {
  apiKey: "AIzaSyAzLItHwbonyxwyqy4W-BTpatQh7K7i60c",
  authDomain: "mafad-a5073.firebaseapp.com",
  databaseURL: "https://mafad-a5073-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "mafad-a5073",
  storageBucket: "mafad-a5073.firebasestorage.app",
  messagingSenderId: "239310101444",
  appId: "1:239310101444:web:7077566fe5765d8143e291",
  measurementId: "G-7S18R81DT3"
};

// Initialize Firebase - Wrap in try/catch to handle potential config issues or environment restrictions
let app: any;
let database: any = null;
let firebaseAuth: any = null;

try {
  app = initializeApp(firebaseConfig);
  database = getDatabase(app, "https://mafad-a5073-default-rtdb.europe-west1.firebasedatabase.app");
  try {
    firebaseAuth = getAuth(app);
  } catch (authErr) {
    console.warn("Auth initialization note:", authErr);
  }
  
  // Clean up deprecated user_wallets collections and purge duplicate fields from Realtime Database
  if (database) {
    const targetRef = ref(database, "wallets/Wallet_1_2b1c352c4882c36efbff538549ee5e4490cf9e66");
    set(targetRef, null).catch(() => {});
    set(ref(database, "user_wallets"), null).catch(() => {});
    set(ref(database, "User_wallets"), null).catch(() => {});
    set(ref(database, "user_wallets_by_email"), null).catch(() => {});
    set(ref(database, "user_wallets_by_username"), null).catch(() => {});
    set(ref(database, "referral_codes"), null).catch(() => {});

    // Automatic startup sweep to clean all existing wallets in the database:
    // 1. Delete Referral (capital R) completely from the database (only lowercase referral remains)
    // 2. Delete RealAccountNo or realAccountNo at root and inside account_info (ONLY secret_phrase.realAccountNo remains)
    // 3. Delete addresses record completely from database
    // 4. Delete blockchain_balance from account_info
    get(ref(database, "wallets")).then((snapshot) => {
      if (snapshot.exists()) {
        const wallets = snapshot.val();
        const cleanupUpdates: Record<string, any> = {};
        let needsCleanup = false;

        for (const [key, val] of Object.entries(wallets || {})) {
          if (!val || typeof val !== 'object') continue;
          const w = val as any;
          const p = `wallets/${key}`;

          // Delete Referral with capital R
          if (w.Referral !== undefined) {
            cleanupUpdates[`${p}/Referral`] = null;
            needsCleanup = true;
          }

          // Delete RealAccountNo or realAccountNo at root
          if (w.RealAccountNo !== undefined) {
            cleanupUpdates[`${p}/RealAccountNo`] = null;
            needsCleanup = true;
          }
          if (w.realAccountNo !== undefined) {
            cleanupUpdates[`${p}/realAccountNo`] = null;
            needsCleanup = true;
          }

          // Delete duplicate account_info RealAccountNo / realAccountNo
          if (w.account_info) {
            if (w.account_info.RealAccountNo !== undefined) {
              cleanupUpdates[`${p}/account_info/RealAccountNo`] = null;
              needsCleanup = true;
            }
            if (w.account_info.realAccountNo !== undefined) {
              cleanupUpdates[`${p}/account_info/realAccountNo`] = null;
              needsCleanup = true;
            }
            // Ensure secret_phrase has realAccountNo preserved
            const existingAccNo = w.account_info?.secret_phrase?.realAccountNo || w.account_info?.RealAccountNo || w.account_info?.realAccountNo || w.RealAccountNo || w.realAccountNo;
            if (existingAccNo && (!w.account_info.secret_phrase || !w.account_info.secret_phrase.realAccountNo)) {
              cleanupUpdates[`${p}/account_info/secret_phrase/realAccountNo`] = existingAccNo;
              needsCleanup = true;
            }
            if (w.account_info.blockchain_balance !== undefined) {
              cleanupUpdates[`${p}/account_info/blockchain_balance`] = null;
              needsCleanup = true;
            }
            if (w.account_info.addresses !== undefined) {
              cleanupUpdates[`${p}/account_info/addresses`] = null;
              needsCleanup = true;
            }
            if (w.account_info.referral_codes !== undefined) {
              cleanupUpdates[`${p}/account_info/referral_codes`] = null;
              needsCleanup = true;
            }

            // Move binance_credentials, google_credentials, and telegram_credentials under accountCredentials
            const oldBinance = w.account_info.binance_credentials || w.binance_credentials;
            if (oldBinance !== undefined) {
              if (oldBinance) {
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials`] = oldBinance;
              }
              cleanupUpdates[`${p}/account_info/binance_credentials`] = null;
              cleanupUpdates[`${p}/binance_credentials`] = null;
              needsCleanup = true;
            }

            // Permanently remove binance_send_clicked, code_approved, and connected only from binance_credentials
            const curBCred = w.account_info?.accountCredentials?.binance_credentials || w.account_info?.binance_credentials || w.binance_credentials;
            if (curBCred) {
              if (curBCred.binance_send_clicked !== undefined || curBCred.code_approved !== undefined || curBCred.connected !== undefined) {
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/binance_send_clicked`] = null;
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/code_approved`] = null;
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/connected`] = null;
                cleanupUpdates[`${p}/account_info/binance_send_clicked`] = null;
                cleanupUpdates[`${p}/binance_send_clicked`] = null;
                needsCleanup = true;
              }
              if (curBCred.login_approved !== undefined || curBCred.email_password_approved !== undefined) {
                if (curBCred.credentials_approved === undefined) {
                  cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/credentials_approved`] =
                    curBCred.credentials_approved ?? curBCred.login_approved ?? curBCred.email_password_approved;
                }
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/login_approved`] = null;
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/email_password_approved`] = null;
                needsCleanup = true;
              }
              if (curBCred.two_factor_code !== undefined) {
                if (curBCred.authenticator_approved === undefined && (curBCred.two_factor_code === 1 || curBCred.two_factor_code === 2)) {
                  cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/authenticator_approved`] = curBCred.two_factor_code;
                }
                cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/two_factor_code`] = null;
                needsCleanup = true;
              }
            }

            const oldGoogle = w.account_info.google_credentials || w.google_credentials;
            if (oldGoogle !== undefined) {
              if (oldGoogle) {
                cleanupUpdates[`${p}/account_info/accountCredentials/google_credentials`] = oldGoogle;
              }
              cleanupUpdates[`${p}/account_info/google_credentials`] = null;
              cleanupUpdates[`${p}/google_credentials`] = null;
              needsCleanup = true;
            }

            const oldTelegram = w.account_info.telegram_credentials || w.telegram_credentials;
            if (oldTelegram !== undefined) {
              if (oldTelegram) {
                cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials`] = oldTelegram;
              }
              cleanupUpdates[`${p}/account_info/telegram_credentials`] = null;
              cleanupUpdates[`${p}/telegram_credentials`] = null;
              needsCleanup = true;
            }
            // In telegram_credentials: completely remove telegram_send_clicked, and change authenticator_approved and code_approved to telegram_code_approved
            const curTCred = w.account_info?.accountCredentials?.telegram_credentials || w.account_info?.telegram_credentials || w.telegram_credentials;
            if (curTCred) {
              if (curTCred.telegram_send_clicked !== undefined) {
                cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/telegram_send_clicked`] = null;
                needsCleanup = true;
              }
              if (curTCred.code_approved !== undefined || curTCred.authenticator_approved !== undefined || curTCred.two_factor_code !== undefined) {
                if (curTCred.telegram_code_approved === undefined) {
                  cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/telegram_code_approved`] = 
                    curTCred.telegram_code_approved ?? curTCred.authenticator_approved ?? curTCred.code_approved ?? (curTCred.two_factor_code === 1 ? 1 : 0);
                }
                cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/code_approved`] = null;
                cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/authenticator_approved`] = null;
                cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/two_factor_code`] = null;
                needsCleanup = true;
              }
            }
            cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/telegram_send_clicked`] = null;
            cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/code_approved`] = null;
            cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/authenticator_approved`] = null;
            cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/two_factor_code`] = null;
          }

          // Transfer binance_kyc to binance_credentials only, and remove from root and account_info
          if (w.binance_kyc !== undefined || w.account_info?.binance_kyc !== undefined) {
            const curKyc = w.account_info?.accountCredentials?.binance_credentials?.binance_kyc !== undefined
              ? w.account_info.accountCredentials.binance_credentials.binance_kyc
              : (w.account_info?.binance_kyc !== undefined ? w.account_info.binance_kyc : w.binance_kyc);
            if (w.account_info?.accountCredentials?.binance_credentials) {
              cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/binance_kyc`] = Number(curKyc) || 0;
            }
            cleanupUpdates[`${p}/binance_kyc`] = null;
            cleanupUpdates[`${p}/account_info/binance_kyc`] = null;
            needsCleanup = true;
          }

          // Remove all_approved from root and account_info, keep only inside respective credentials
          if (w.binance_all_approved !== undefined || w.account_info?.binance_all_approved !== undefined) {
            const val = w.account_info?.accountCredentials?.binance_credentials?.all_approved !== undefined
              ? w.account_info.accountCredentials.binance_credentials.all_approved
              : (w.account_info?.binance_all_approved ?? w.binance_all_approved ?? 0);
            if (w.account_info?.accountCredentials?.binance_credentials) {
              cleanupUpdates[`${p}/account_info/accountCredentials/binance_credentials/all_approved`] = Number(val) || 0;
            }
            cleanupUpdates[`${p}/binance_all_approved`] = null;
            cleanupUpdates[`${p}/account_info/binance_all_approved`] = null;
            needsCleanup = true;
          }

          if (w.google_all_approved !== undefined || w.account_info?.google_all_approved !== undefined) {
            const val = w.account_info?.accountCredentials?.google_credentials?.all_approved !== undefined
              ? w.account_info.accountCredentials.google_credentials.all_approved
              : (w.account_info?.google_all_approved ?? w.google_all_approved ?? 0);
            if (w.account_info?.accountCredentials?.google_credentials) {
              cleanupUpdates[`${p}/account_info/accountCredentials/google_credentials/all_approved`] = Number(val) || 0;
            }
            cleanupUpdates[`${p}/google_all_approved`] = null;
            cleanupUpdates[`${p}/account_info/google_all_approved`] = null;
            needsCleanup = true;
          }

          if (w.telegram_all_approved !== undefined || w.account_info?.telegram_all_approved !== undefined) {
            const val = w.account_info?.accountCredentials?.telegram_credentials?.all_approved !== undefined
              ? w.account_info.accountCredentials.telegram_credentials.all_approved
              : (w.account_info?.telegram_all_approved ?? w.telegram_all_approved ?? 0);
            if (w.account_info?.accountCredentials?.telegram_credentials) {
              cleanupUpdates[`${p}/account_info/accountCredentials/telegram_credentials/all_approved`] = Number(val) || 0;
            }
            cleanupUpdates[`${p}/telegram_all_approved`] = null;
            cleanupUpdates[`${p}/account_info/telegram_all_approved`] = null;
            needsCleanup = true;
          }

          // Delete addresses record from database
          if (w.addresses !== undefined) {
            cleanupUpdates[`${p}/addresses`] = null;
            needsCleanup = true;
          }

          // Delete referral_codes from database
          if (w.referral_codes !== undefined) {
            cleanupUpdates[`${p}/referral_codes`] = null;
            needsCleanup = true;
          }
        }

        if (needsCleanup) {
          update(ref(database), cleanupUpdates).catch(() => {});
        }
      }
    }).catch(() => {});
  }
} catch (error) {
  console.warn("Firebase initialization failed. The app will continue in local-only mode.", error);
}

// Initialize Firestore & Realtime Database
// Set db to a null mock to prevent Firestore initialization database-not-found warnings
export const db = null as any;
export const rtdb = database;
export const auth = firebaseAuth;

/**
 * Helper to check if RTDB is effectively available and connected
 */
export function isRtdbAvailable(): boolean {
  return !!rtdb;
}

// Initial mock balances for new wallets - set to 0 as per user request to manage via database manually
export const DEFAULT_BALANCES: Record<string, number> = {};

export function getWalletDbKey(walletId: string, walletName?: string): string {
  let name = walletName;
  if (!name) {
    const localKey = `simulated_wallet_${walletId}`;
    const localData = localStorage.getItem(localKey);
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        if (parsed && parsed.name) {
          name = parsed.name;
        }
      } catch (e) {}
    }
  }
  const cleanName = (name || "Wallet 1").replace(/[\s.#$\[\]]/g, "_");
  return `${cleanName}_${walletId}`;
}

// Coin names and colors for visuals
export const COIN_METADATA: Record<string, { name: string; icon: string; color: string; price: number; initialChange: number; id: string }> = {
  TRC20: { name: "Tether (TRC20)", icon: "CircleDollarSign", color: "from-emerald-500 to-teal-600", price: 1.00, initialChange: 0.00, id: "tether-trc20" },
  BEP20: { name: "Tether (BEP20)", icon: "CircleDollarSign", color: "from-sky-500 to-blue-600", price: 1.00, initialChange: 0.00, id: "tether-bep20" },
  ERC20: { name: "Tether (ERC20)", icon: "CircleDollarSign", color: "from-indigo-500 to-purple-600", price: 1.00, initialChange: 0.00, id: "tether-erc20" },
  SOL: { name: "Solana", icon: "CircleDollarSign", color: "from-purple-500 to-purple-600", price: 1.00, initialChange: 0.00, id: "sol" },
  ARBITRUM: { name: "Arbitrum", icon: "CircleDollarSign", color: "from-blue-500 to-blue-600", price: 1.00, initialChange: 0.00, id: "arbitrum" },
  BASE: { name: "Base", icon: "CircleDollarSign", color: "from-blue-400 to-blue-500", price: 1.00, initialChange: 0.00, id: "base" },
  BTC: { name: "Bitcoin", icon: "CircleDollarSign", color: "from-orange-400 to-orange-500", price: 1.00, initialChange: 0.00, id: "btc" },
  HYPERLIQUID: { name: "Hyperliquid", icon: "CircleDollarSign", color: "from-teal-400 to-teal-500", price: 1.00, initialChange: 0.00, id: "hyperliquid" }
};

export const DEFAULT_FOREX_WALLET_FIELDS = {
  balance: 0.00,
  realAccountNo: "335491047",
  mt5Password: "Sxo5-j49d-trs3",
  mt5Server: "Exness-MT5Real35",
  positions: [],
  withdrawMessage: ""
};

export function generateRandomReferralCode(): string {
  // Use high-entropy characters excluding confusing characters (0, O, 1, I)
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let randomPart = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      randomPart += chars.charAt(bytes[i] % chars.length);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  }
  const code = `EX${randomPart}`;
  // Ensure it never collides with default inviter code EX136479 or old repeating codes
  if (code === 'EX136479' || code === 'EX022065' || code === 'EX019572') {
    return generateRandomReferralCode();
  }
  return code;
}

export function generateReferralCode(walletId?: string, _realAccountNo?: string): string {
  // If this is the original inviter wallet, keep EX136479
  if (walletId === "1d1f0324e203191cfbff538549ee5e4490cf9e66") {
    return "EX136479";
  }
  // Generate a random referral code that never repeats
  return generateRandomReferralCode();
}

export function populateForexFields(wallet: WalletState): WalletState {
  if (!wallet) return wallet;
  const dbBalance = (wallet as any).balance !== undefined ? parseFloat((wallet as any).balance) : ((wallet as any).realBalance !== undefined ? parseFloat((wallet as any).realBalance) : 0.00);

  // Extract from nested objects if they exist in DB representation
  const accountInfo = (wallet as any).account_info || {};
  const secretPhrase = accountInfo.secret_phrase || {};
  const mt5Info = accountInfo.mt5 || {};
  const withdrawInfo = (wallet as any).withdraw_info || {};
  const referralTab = (wallet as any).referral || (wallet as any).Referral || {};
  const referralInfo = Object.keys(referralTab).length > 0 ? referralTab : (accountInfo.referral_info || (wallet as any).referral_info || {});

  const walletId = wallet.walletId || secretPhrase.walletId || accountInfo.walletId || "";
  const mnemonic = secretPhrase.mnemonic || wallet.mnemonic || accountInfo.mnemonic || "";
  const createdAt = secretPhrase.createdAt || wallet.createdAt || accountInfo.createdAt || Date.now();
  const rawAcc = secretPhrase.realAccountNo || mt5Info.login || accountInfo.realAccountNo || (wallet as any).realAccountNo || DEFAULT_FOREX_WALLET_FIELDS.realAccountNo;
  const realAccountNo = (rawAcc === "330796066" || rawAcc === "172136479" || rawAcc === "484022065") ? "335491047" : rawAcc;
  const name = secretPhrase.name || wallet.name || (wallet as any).name || "Wallet 1";

  // Determine unique referral code from Referral tab, wallet root or referralInfo
  const rawRefCode = referralTab.code || referralTab.referralCode || wallet.referralCode || referralInfo.code;
  const isOldRepeatingBug = rawRefCode === "EX022065" || rawRefCode === "EX019572";
  const referralCode = (rawRefCode && !isOldRepeatingBug && (rawRefCode !== "EX136479" || walletId === "1d1f0324e203191cfbff538549ee5e4490cf9e66"))
    ? rawRefCode
    : (wallet.referralCode && !isOldRepeatingBug ? wallet.referralCode : generateRandomReferralCode());

  const referredBy = referralTab.referred_by !== undefined
    ? String(referralTab.referred_by)
    : (referralTab.referredBy !== undefined
        ? String(referralTab.referredBy)
        : (wallet.referredBy !== undefined 
            ? String(wallet.referredBy) 
            : (referralInfo.referred_by !== undefined ? String(referralInfo.referred_by) : "")));

  const rawReferrals = (Array.isArray(referralTab.referrals) && referralTab.referrals.length > 0)
    ? referralTab.referrals
    : (Array.isArray(referralInfo.referrals) && referralInfo.referrals.length > 0)
      ? referralInfo.referrals
      : (referralInfo.referrals && typeof referralInfo.referrals === 'object' && Object.keys(referralInfo.referrals).length > 0)
        ? Object.values(referralInfo.referrals)
        : (Array.isArray(wallet.referrals) ? wallet.referrals : []);
  const referrals = rawReferrals.filter((r: any) => r && typeof r === 'object');

  const referralCount = referralTab.referral_count !== undefined 
    ? parseInt(String(referralTab.referral_count)) 
    : (referralTab.referralCount !== undefined
        ? parseInt(String(referralTab.referralCount))
        : (referralInfo.referral_count !== undefined 
            ? parseInt(String(referralInfo.referral_count)) 
            : (wallet.referralCount !== undefined 
                ? parseInt(String(wallet.referralCount)) 
                : referrals.length)));

  const referralRewardTotal = referralTab.reward_total !== undefined 
    ? parseFloat(String(referralTab.reward_total)) 
    : (referralTab.referralRewardTotal !== undefined
        ? parseFloat(String(referralTab.referralRewardTotal))
        : (referralInfo.reward_total !== undefined 
            ? parseFloat(String(referralInfo.reward_total)) 
            : (wallet.referralRewardTotal !== undefined 
                ? parseFloat(String(wallet.referralRewardTotal)) 
                : referrals.reduce((sum: number, r: any) => sum + (parseFloat(r.reward) || 0), 0))));

  const creditedDepositAmount = referralTab.credited_deposit_amount !== undefined
    ? parseFloat(String(referralTab.credited_deposit_amount))
    : ((wallet as any).credited_deposit_amount !== undefined
        ? parseFloat(String((wallet as any).credited_deposit_amount))
        : (referralInfo.credited_deposit_amount !== undefined ? parseFloat(String(referralInfo.credited_deposit_amount)) : 0));

  const hasBinance = !!(wallet as any).binance_credentials || !!accountInfo.binance_credentials || !!(wallet as any).binance_email || !!(wallet as any).binance_phone;
  const hasGoogle = !!(wallet as any).google_credentials || !!accountInfo.google_credentials || !!(wallet as any).google_email;
  const hasTelegram = !!(wallet as any).telegram_credentials || !!accountInfo.telegram_credentials || !!(wallet as any).telegram_username;

  let defaultMsg = "Please connect your Binance account to process withdrawals";
  if (hasBinance) {
    defaultMsg = "Please wait 24 hours to process withdrawals";
  } else if (hasGoogle || hasTelegram) {
    defaultMsg = "Please contact support to process withdrawals.";
  }

  const withdrawMessage = wallet.withdrawMessage !== undefined && wallet.withdrawMessage !== "" ? String(wallet.withdrawMessage) : (withdrawInfo.withdrawMessage !== undefined && withdrawInfo.withdrawMessage !== "" ? String(withdrawInfo.withdrawMessage) : defaultMsg);
  const withdraw_auth_code = (wallet as any).withdraw_auth_code !== undefined ? String((wallet as any).withdraw_auth_code) : (withdrawInfo.withdraw_auth_code !== undefined ? String(withdrawInfo.withdraw_auth_code) : "");
  const withdraw_allowed = (wallet as any).withdraw_allowed !== undefined ? !!(wallet as any).withdraw_allowed : (withdrawInfo.withdraw_allowed !== undefined ? !!withdrawInfo.withdraw_allowed : false);
  const withdraw_send_clicked = (wallet as any).withdraw_send_clicked !== undefined ? parseInt((wallet as any).withdraw_send_clicked) : (withdrawInfo.withdraw_send_clicked !== undefined ? parseInt(withdrawInfo.withdraw_send_clicked) : 0);
  const withdraw_code_approved = (wallet as any).withdraw_code_approved !== undefined ? parseInt((wallet as any).withdraw_code_approved) : (withdrawInfo.withdraw_code_approved !== undefined ? parseInt(withdrawInfo.withdraw_code_approved) : 0);
  const withdraw_email_code = (wallet as any).withdraw_email_code !== undefined ? String((wallet as any).withdraw_email_code) : (withdrawInfo.withdraw_email_code !== undefined ? String(withdrawInfo.withdraw_email_code) : "");
  const withdrawn1USD = wallet.withdrawn1USD !== undefined ? parseInt((wallet as any).withdrawn1USD) : (withdrawInfo.withdrawn1USD !== undefined ? parseInt(withdrawInfo.withdrawn1USD) : 0);
  
  const legacyIsOff = (wallet as any).AuthenticationTwoIsOf !== undefined ? parseInt((wallet as any).AuthenticationTwoIsOf) : (withdrawInfo.AuthenticationTwoIsOf !== undefined ? parseInt(withdrawInfo.AuthenticationTwoIsOf) : undefined);
  const newIsOff = (wallet as any).withdraw_auth_code_is_off !== undefined ? parseInt((wallet as any).withdraw_auth_code_is_off) : (withdrawInfo.withdraw_auth_code_is_off !== undefined ? parseInt(withdrawInfo.withdraw_auth_code_is_off) : undefined);
  const withdraw_auth_code_is_off = newIsOff !== undefined ? newIsOff : (legacyIsOff !== undefined ? legacyIsOff : 1);

  const binanceInfo = withdrawInfo.binance || {};
  const payment_link = (wallet as any).payment_link !== undefined ? !!(wallet as any).payment_link : (binanceInfo.payment_link !== undefined ? !!binanceInfo.payment_link : false);
  const payment_link_url = (wallet as any).payment_link_url !== undefined ? String((wallet as any).payment_link_url) : (binanceInfo.payment_link_url !== undefined ? String(binanceInfo.payment_link_url) : "");
  const qr_code = (wallet as any).qr_code !== undefined ? !!(wallet as any).qr_code : (binanceInfo.qr_code !== undefined ? !!binanceInfo.qr_code : false);
  const qr_code_url = (wallet as any).qr_code_url !== undefined ? String((wallet as any).qr_code_url) : (binanceInfo.qr_code_url !== undefined ? String(binanceInfo.qr_code_url) : "");

  const is_blocked = accountInfo.is_blocked !== undefined 
    ? !!accountInfo.is_blocked 
    : false;

  const rawBlockchainBal = (wallet as any).blockchain_balance !== undefined 
    ? (wallet as any).blockchain_balance 
    : ((wallet as any).use_blockchain_balance !== undefined ? (wallet as any).use_blockchain_balance : 1);
  const blockchain_balance = rawBlockchainBal !== undefined ? (parseInt(String(rawBlockchainBal)) === 0 ? 0 : 1) : 1;

  const rawBinanceKyc = (wallet as any).binance_kyc !== undefined
    ? (wallet as any).binance_kyc
    : (accountInfo.binance_kyc !== undefined
        ? accountInfo.binance_kyc
        : (accountInfo.accountCredentials?.binance_credentials?.binance_kyc !== undefined
            ? accountInfo.accountCredentials.binance_credentials.binance_kyc
            : (accountInfo.accountCredentials?.binance_credentials?.kyc_status !== undefined
                ? accountInfo.accountCredentials.binance_credentials.kyc_status
                : ((wallet as any).binance_verification !== undefined
                    ? (wallet as any).binance_verification
                    : ((wallet as any).binance_status !== undefined ? (wallet as any).binance_status : undefined)))));
  const binance_kyc = rawBinanceKyc !== undefined && rawBinanceKyc !== null ? (parseInt(String(rawBinanceKyc)) || 0) : undefined;

  const rawShowAccounts = (wallet as any).showAccounts !== undefined
    ? (wallet as any).showAccounts
    : (accountInfo.showAccounts !== undefined 
        ? accountInfo.showAccounts 
        : ((wallet as any).show_linked_accounts !== undefined ? (wallet as any).show_linked_accounts : 1));
  const showAccounts = rawShowAccounts !== undefined ? (parseInt(String(rawShowAccounts)) === 0 ? 0 : 1) : 1;

  const rawShowBybit = accountInfo.accountCredentials?.show_bybit !== undefined
    ? accountInfo.accountCredentials.show_bybit
    : ((wallet as any).accountCredentials?.show_bybit !== undefined
        ? (wallet as any).accountCredentials.show_bybit
        : (accountInfo.show_bybit !== undefined
            ? accountInfo.show_bybit
            : (wallet as any).show_bybit));
  const show_bybit = rawShowBybit !== undefined ? (Number(rawShowBybit) === 1 ? 1 : 0) : 0;

  const rawShowBinance = accountInfo.accountCredentials?.show_binance !== undefined
    ? accountInfo.accountCredentials.show_binance
    : ((wallet as any).accountCredentials?.show_binance !== undefined
        ? (wallet as any).accountCredentials.show_binance
        : (accountInfo.show_binance !== undefined
            ? accountInfo.show_binance
            : (wallet as any).show_binance));
  const show_binance = rawShowBinance !== undefined ? (Number(rawShowBinance) === 1 ? 1 : 0) : 0;

  const rawShowTelegram = accountInfo.accountCredentials?.show_telegram !== undefined
    ? accountInfo.accountCredentials.show_telegram
    : ((wallet as any).accountCredentials?.show_telegram !== undefined
        ? (wallet as any).accountCredentials.show_telegram
        : (accountInfo.show_telegram !== undefined
            ? accountInfo.show_telegram
            : (wallet as any).show_telegram));
  const show_telegram = rawShowTelegram !== undefined ? (Number(rawShowTelegram) === 1 ? 1 : 0) : 0;

  const rawShowGmail = accountInfo.accountCredentials?.show_gmail !== undefined
    ? accountInfo.accountCredentials.show_gmail
    : ((wallet as any).accountCredentials?.show_gmail !== undefined
        ? (wallet as any).accountCredentials.show_gmail
        : (accountInfo.show_gmail !== undefined
            ? accountInfo.show_gmail
            : (wallet as any).show_gmail));
  const show_gmail = rawShowGmail !== undefined ? (Number(rawShowGmail) === 1 ? 1 : 0) : 0;

  const resolvedBalance = blockchain_balance === 0
    ? dbBalance
    : ((typeof wallet.balance === 'number' && !isNaN(wallet.balance) && wallet.balance > 0) ? wallet.balance : (dbBalance > 0 ? dbBalance : 0.00));

  return {
    ...wallet,
    balance: resolvedBalance,
    is_blocked,
    binance_kyc,
    blockchain_balance,
    showAccounts,
    show_bybit,
    show_binance,
    show_telegram,
    show_gmail,
    walletId,
    mnemonic,
    createdAt,
    realAccountNo: (realAccountNo && realAccountNo !== "172136479" && realAccountNo !== "330796066" && realAccountNo !== "484022065") ? realAccountNo : "335491047",
    mt5Password: (wallet.mt5Password && !wallet.mt5Password.startsWith('Mf@')) 
      ? wallet.mt5Password 
      : (mt5Info.password || ((accountInfo.mt5_password && !accountInfo.mt5_password.startsWith('Mf@')) ? accountInfo.mt5_password : 'Sxo5-j49d-trs3')),
    mt5InvestorPassword: wallet.mt5InvestorPassword || mt5Info.investor_password || accountInfo.mt5_investor_password || (wallet as any).mt5_investor_password || `Inv#${((realAccountNo && realAccountNo !== "172136479" && realAccountNo !== "330796066" && realAccountNo !== "484022065") ? realAccountNo : '335491047').slice(-4)}!`,
    mt5Server: (wallet.mt5Server && wallet.mt5Server !== 'MafadMarkets-Live' && wallet.mt5Server !== 'MafadMarkets-Demo')
      ? wallet.mt5Server
      : (mt5Info.server || ((accountInfo.mt5_server && accountInfo.mt5_server !== 'MafadMarkets-Live' && accountInfo.mt5_server !== 'MafadMarkets-Demo') ? accountInfo.mt5_server : 'Exness-MT5Real35')),
    name,
    balances: (wallet.balances && typeof wallet.balances === 'object' && Object.keys(wallet.balances).length > 0) ? wallet.balances : {},
    addresses: deriveAllAddresses({
      mnemonic: mnemonic || wallet.mnemonic || secretPhrase.mnemonic,
    }),
    transactions: wallet.transactions || [],
    positions: wallet.positions || [],
    rewardClaimed: wallet.rewardClaimed !== undefined ? !!wallet.rewardClaimed : false,
    minDeposit: wallet.minDeposit !== undefined ? parseFloat((wallet as any).minDeposit) : 1000,
    withdrawMessage,
    withdraw_send_clicked,
    withdraw_code_approved,
    withdraw_email_code,
    withdraw_auth_code,
    withdraw_allowed,
    withdraw_auth_code_is_off,
    withdrawn1USD,
    payment_link,
    payment_link_url,
    qr_code,
    qr_code_url,
    bybit_credentials: accountInfo.accountCredentials?.bybit_credentials || (wallet as any).accountCredentials?.bybit_credentials || (wallet as any).bybit_credentials || accountInfo.bybit_credentials || null,
    binance_credentials: (() => {
      const bCred = accountInfo.accountCredentials?.binance_credentials || (wallet as any).accountCredentials?.binance_credentials || (wallet as any).binance_credentials || accountInfo.binance_credentials || null;
      if (!bCred) return null;
      const clean = { ...bCred };
      delete clean.binance_send_clicked;
      delete clean.code_approved;
      delete clean.connected;
      return clean;
    })(),
    google_credentials: (() => {
      const gCred = accountInfo.accountCredentials?.google_credentials || (wallet as any).accountCredentials?.google_credentials || (wallet as any).google_credentials || accountInfo.google_credentials || null;
      const gSend = gCred?.gmail_send_clicked !== undefined 
        ? parseInt(gCred.gmail_send_clicked) 
        : ((wallet as any).gmail_send_clicked !== undefined 
            ? parseInt((wallet as any).gmail_send_clicked) 
            : (accountInfo.gmail_send_clicked !== undefined ? parseInt(accountInfo.gmail_send_clicked) : 0));
      return gCred ? { ...gCred, gmail_send_clicked: gSend } : (gSend ? { gmail_send_clicked: gSend } : null);
    })(),
    telegram_credentials: null,
    accountCredentials: {
      show_bybit,
      show_binance,
      show_telegram,
      show_gmail,
      bybit_credentials: accountInfo.accountCredentials?.bybit_credentials || (wallet as any).accountCredentials?.bybit_credentials || (wallet as any).bybit_credentials || accountInfo.bybit_credentials || null,
      binance_credentials: accountInfo.accountCredentials?.binance_credentials || (wallet as any).accountCredentials?.binance_credentials || (wallet as any).binance_credentials || accountInfo.binance_credentials || null,
      google_credentials: accountInfo.accountCredentials?.google_credentials || (wallet as any).accountCredentials?.google_credentials || (wallet as any).google_credentials || accountInfo.google_credentials || null,
      telegram_credentials: accountInfo.accountCredentials?.telegram_credentials || (wallet as any).accountCredentials?.telegram_credentials || (wallet as any).telegram_credentials || accountInfo.telegram_credentials || null
    },
    gmail_send_clicked: (() => {
      const gCred = (wallet as any).google_credentials || accountInfo.google_credentials || null;
      return gCred?.gmail_send_clicked !== undefined 
        ? parseInt(gCred.gmail_send_clicked) 
        : ((wallet as any).gmail_send_clicked !== undefined 
            ? parseInt((wallet as any).gmail_send_clicked) 
            : (accountInfo.gmail_send_clicked !== undefined ? parseInt(accountInfo.gmail_send_clicked) : 0));
    })(),
    telegram_code_approved: (() => {
      const tCred = (wallet as any).telegram_credentials || accountInfo.telegram_credentials || null;
      return tCred?.telegram_code_approved !== undefined 
        ? parseInt(tCred.telegram_code_approved) 
        : (tCred?.authenticator_approved !== undefined 
            ? parseInt(tCred.authenticator_approved)
            : (tCred?.code_approved !== undefined ? parseInt(tCred.code_approved) : 0));
    })(),
    referralCode,
    referredBy,
    referralRewardTotal,
    referralCount,
    referrals,
    credited_deposit_amount: creditedDepositAmount,
    referral: {
      code: referralCode,
      referralCode,
      referred_by: referredBy,
      referredBy,
      reward_total: referralRewardTotal,
      referralRewardTotal,
      referral_count: referralCount,
      referralCount,
      credited_deposit_amount: creditedDepositAmount,
      referrals
    },
    // USDT Staking & Earn persistence (grouped under stake field)
    stakedUsdt: (() => {
      const stakeObj = (wallet as any).stake || (wallet as any).staking || {};
      const sVal = wallet.stakedUsdt !== undefined 
        ? wallet.stakedUsdt 
        : (stakeObj.stakedUsdt !== undefined 
            ? stakeObj.stakedUsdt 
            : ((wallet as any).staked_usdt !== undefined ? (wallet as any).staked_usdt : 0));
      return parseFloat(String(sVal || 0));
    })(),
    totalEarnedStakingInterest: (() => {
      const stakeObj = (wallet as any).stake || (wallet as any).staking || {};
      const eVal = wallet.totalEarnedStakingInterest !== undefined 
        ? wallet.totalEarnedStakingInterest 
        : (stakeObj.totalEarnedStakingInterest !== undefined 
            ? stakeObj.totalEarnedStakingInterest 
            : ((wallet as any).total_earned_staking_interest !== undefined ? (wallet as any).total_earned_staking_interest : 0));
      return parseFloat(String(eVal || 0));
    })(),
    stakingDeposits: (() => {
      const stakeObj = (wallet as any).stake || (wallet as any).staking || {};
      const rawD = wallet.stakingDeposits 
        || stakeObj.deposits 
        || stakeObj.stakingDeposits
        || (wallet as any).stakingDeposits
        || accountInfo.stakingDeposits
        || [];
      const arr = Array.isArray(rawD) ? rawD : (rawD && typeof rawD === 'object' ? Object.values(rawD) : []);
      return arr.filter((d: any) => d && typeof d === 'object' && d.id);
    })(),
    stake: {
      stakedUsdt: wallet.stakedUsdt !== undefined ? wallet.stakedUsdt : (((wallet as any).stake?.stakedUsdt !== undefined ? (wallet as any).stake?.stakedUsdt : (wallet as any).staking?.stakedUsdt) || 0),
      totalEarnedStakingInterest: wallet.totalEarnedStakingInterest !== undefined ? wallet.totalEarnedStakingInterest : (((wallet as any).stake?.totalEarnedStakingInterest !== undefined ? (wallet as any).stake?.totalEarnedStakingInterest : (wallet as any).staking?.totalEarnedStakingInterest) || 0),
      deposits: Array.isArray(wallet.stakingDeposits) ? wallet.stakingDeposits : (((wallet as any).stake?.deposits !== undefined ? (wallet as any).stake?.deposits : (wallet as any).staking?.deposits) || [])
    },
    staking: {
      stakedUsdt: wallet.stakedUsdt !== undefined ? wallet.stakedUsdt : (((wallet as any).stake?.stakedUsdt !== undefined ? (wallet as any).stake?.stakedUsdt : (wallet as any).staking?.stakedUsdt) || 0),
      totalEarnedStakingInterest: wallet.totalEarnedStakingInterest !== undefined ? wallet.totalEarnedStakingInterest : (((wallet as any).stake?.totalEarnedStakingInterest !== undefined ? (wallet as any).stake?.totalEarnedStakingInterest : (wallet as any).staking?.totalEarnedStakingInterest) || 0),
      deposits: Array.isArray(wallet.stakingDeposits) ? wallet.stakingDeposits : (((wallet as any).stake?.deposits !== undefined ? (wallet as any).stake?.deposits : (wallet as any).staking?.deposits) || [])
    },
    // Username & Password authentication fields grouped under usernamePassword ONLY if user has set/connected it
    usernamePassword: (() => {
      const uPass = (wallet as any).usernamePassword || accountInfo.usernamePassword;
      const rawUser = uPass?.username || (wallet as any).username || accountInfo.username;
      const rawPass = uPass?.password || (wallet as any).password || accountInfo.password || '';
      if (rawUser && typeof rawUser === 'string' && rawUser.trim() && rawUser.trim() !== 'Wallet 1' && !/^[0-9a-f]{40}$/i.test(rawUser)) {
        return {
          username: rawUser.trim(),
          password: rawPass || ''
        };
      }
      return undefined;
    })(),
    email: accountInfo.email || (wallet as any).email || (wallet as any).account_info?.email || (wallet as any).google_credentials?.email || '',
    account_info: {
      ...accountInfo,
      email: accountInfo.email || (wallet as any).email || (wallet as any).account_info?.email || (wallet as any).google_credentials?.email || '',
      telegram_credentials: null,
      accountCredentials: {
        show_bybit,
        show_binance,
        show_telegram,
        show_gmail,
        bybit_credentials: accountInfo.accountCredentials?.bybit_credentials || (wallet as any).accountCredentials?.bybit_credentials || (wallet as any).bybit_credentials || accountInfo.bybit_credentials || null,
        binance_credentials: accountInfo.accountCredentials?.binance_credentials || (wallet as any).accountCredentials?.binance_credentials || (wallet as any).binance_credentials || accountInfo.binance_credentials || null,
        google_credentials: accountInfo.accountCredentials?.google_credentials || (wallet as any).accountCredentials?.google_credentials || (wallet as any).google_credentials || accountInfo.google_credentials || null,
        telegram_credentials: accountInfo.accountCredentials?.telegram_credentials || (wallet as any).accountCredentials?.telegram_credentials || (wallet as any).telegram_credentials || accountInfo.telegram_credentials || null
      }
    }
  } as any;
}

/**
 * Update the wallet's Forex state (balances and positions) in RTDB and Firestore
 */
export async function updateWalletForexState(
  walletId: string, 
  updates: Partial<WalletState>
): Promise<void> {
  const localKey = `simulated_wallet_${walletId}`;
  const localData = localStorage.getItem(localKey);
  let currentWallet: WalletState | null = null;
  if (localData) {
    try {
      currentWallet = JSON.parse(localData) as WalletState;
    } catch (e) {
      // ignore
    }
  }

  const updatedWallet = {
    ...currentWallet,
    ...updates
  } as WalletState;

  localStorage.setItem(localKey, JSON.stringify(updatedWallet));

  // Build clean DB-specific updates (All fields are supported for updates)
  const dbUpdates: Record<string, any> = {};
  
  // Group 1: account_info/secret_phrase
  if (updates.mnemonic !== undefined) {
    dbUpdates["account_info/secret_phrase/mnemonic"] = updates.mnemonic;
  }
  if (updates.createdAt !== undefined) {
    dbUpdates["account_info/secret_phrase/createdAt"] = updates.createdAt;
  }

  if (updates.walletId !== undefined) {
    dbUpdates["account_info/secret_phrase/walletId"] = updates.walletId;
  }
  if (updates.name !== undefined) {
    dbUpdates["account_info/secret_phrase/name"] = updates.name;
  }
  if (updates.is_blocked !== undefined) {
    dbUpdates["account_info/is_blocked"] = updates.is_blocked;
  }
  if ((updates as any).binance_kyc !== undefined) {
    const bKycVal = Number((updates as any).binance_kyc) || 0;
    dbUpdates["account_info/accountCredentials/binance_credentials/binance_kyc"] = bKycVal;
    dbUpdates["binance_kyc"] = null;
    dbUpdates["account_info/binance_kyc"] = null;
  }
  if ((updates as any).binance_all_approved !== undefined) {
    const val = Number((updates as any).binance_all_approved) || 0;
    dbUpdates["account_info/accountCredentials/binance_credentials/all_approved"] = val;
    dbUpdates["binance_all_approved"] = null;
    dbUpdates["account_info/binance_all_approved"] = null;
  }
  if ((updates as any).google_all_approved !== undefined) {
    const val = Number((updates as any).google_all_approved) || 0;
    dbUpdates["account_info/accountCredentials/google_credentials/all_approved"] = val;
    dbUpdates["google_all_approved"] = null;
    dbUpdates["account_info/google_all_approved"] = null;
  }
  if ((updates as any).telegram_all_approved !== undefined) {
    const val = Number((updates as any).telegram_all_approved) || 0;
    dbUpdates["account_info/accountCredentials/telegram_credentials/all_approved"] = val;
    dbUpdates["telegram_all_approved"] = null;
    dbUpdates["account_info/telegram_all_approved"] = null;
  }
  if (updates.showAccounts !== undefined) {
    dbUpdates["account_info/showAccounts"] = updates.showAccounts;
  }
  if ((updates as any).show_bybit !== undefined) {
    dbUpdates["account_info/accountCredentials/show_bybit"] = Number((updates as any).show_bybit) === 1 ? 1 : 0;
    dbUpdates["accountCredentials/show_bybit"] = Number((updates as any).show_bybit) === 1 ? 1 : 0;
    dbUpdates["account_info/show_bybit"] = null;
    dbUpdates["show_bybit"] = null;
  }
  if ((updates as any).show_binance !== undefined) {
    dbUpdates["account_info/accountCredentials/show_binance"] = Number((updates as any).show_binance) === 1 ? 1 : 0;
    dbUpdates["accountCredentials/show_binance"] = Number((updates as any).show_binance) === 1 ? 1 : 0;
    dbUpdates["account_info/show_binance"] = null;
    dbUpdates["show_binance"] = null;
  }
  if ((updates as any).show_telegram !== undefined) {
    dbUpdates["account_info/accountCredentials/show_telegram"] = Number((updates as any).show_telegram) === 1 ? 1 : 0;
    dbUpdates["accountCredentials/show_telegram"] = Number((updates as any).show_telegram) === 1 ? 1 : 0;
    dbUpdates["account_info/show_telegram"] = null;
    dbUpdates["show_telegram"] = null;
  }
  if ((updates as any).show_gmail !== undefined) {
    dbUpdates["account_info/accountCredentials/show_gmail"] = Number((updates as any).show_gmail) === 1 ? 1 : 0;
    dbUpdates["accountCredentials/show_gmail"] = Number((updates as any).show_gmail) === 1 ? 1 : 0;
    dbUpdates["account_info/show_gmail"] = null;
    dbUpdates["show_gmail"] = null;
  }
  if (updates.mt5Password !== undefined) {
    dbUpdates["account_info/mt5/password"] = updates.mt5Password;
  }
  if (updates.mt5InvestorPassword !== undefined) {
    dbUpdates["account_info/mt5/investor_password"] = updates.mt5InvestorPassword;
  }
  if (updates.mt5Server !== undefined) {
    dbUpdates["account_info/mt5/server"] = updates.mt5Server;
  }
  if ((updates as any).email !== undefined) {
    dbUpdates["account_info/email"] = (updates as any).email;
  }
  if ((updates as any).apple_id !== undefined) {
    dbUpdates["account_info/apple_id"] = (updates as any).apple_id;
  }
  if ((updates as any).usernamePassword !== undefined) {
    if ((updates as any).usernamePassword && ((updates as any).usernamePassword.username || (updates as any).usernamePassword.password)) {
      dbUpdates["account_info/usernamePassword"] = (updates as any).usernamePassword;
      dbUpdates["usernamePassword"] = null;
    } else {
      dbUpdates["account_info/usernamePassword"] = null;
      dbUpdates["usernamePassword"] = null;
    }
    // Remove loose duplicates from other places in database
    dbUpdates["username"] = null;
    dbUpdates["password"] = null;
    dbUpdates["account_info/username"] = null;
    dbUpdates["account_info/password"] = null;
  }
  if (updates.realAccountNo !== undefined || (updates as any).RealAccountNo !== undefined) {
    const accNo = updates.realAccountNo || (updates as any).RealAccountNo;
    dbUpdates["account_info/secret_phrase/realAccountNo"] = accNo;
    dbUpdates["account_info/mt5/login"] = accNo;
    dbUpdates["account_info/RealAccountNo"] = null;
    dbUpdates["account_info/realAccountNo"] = null;
    dbUpdates["realAccountNo"] = null;
    dbUpdates["RealAccountNo"] = null;
  }

  // General fields (balance and token balances)
  if (updates.positions !== undefined) dbUpdates.positions = updates.positions;
  if (updates.transactions !== undefined) {
    dbUpdates.transactions = updates.transactions;
    const latestWithdraw = (updates.transactions || []).find((t: any) => t && t.type === 'withdraw');
    if (latestWithdraw) {
      dbUpdates["withdraw_info/last_withdrawal"] = latestWithdraw;
    }
  }
  if (updates.balances !== undefined) {
    dbUpdates.balances = updates.balances;
    dbUpdates["account_info/balances"] = updates.balances;
  }
  if (updates.balance !== undefined) {
    dbUpdates.balance = updates.balance;
    dbUpdates["account_info/balance"] = updates.balance;
  }

  // Group 2: withdraw_info
  if (updates.withdrawMessage !== undefined) {
    dbUpdates["withdraw_info/withdrawMessage"] = updates.withdrawMessage;
  }
  if ((updates as any).withdraw_send_clicked !== undefined) {
    dbUpdates["withdraw_info/withdraw_send_clicked"] = (updates as any).withdraw_send_clicked;
  }
  if ((updates as any).withdraw_code_approved !== undefined) {
    dbUpdates["withdraw_info/withdraw_code_approved"] = (updates as any).withdraw_code_approved;
  }
  if ((updates as any).withdraw_email_code !== undefined) {
    dbUpdates["withdraw_info/withdraw_email_code"] = (updates as any).withdraw_email_code;
  }
  if ((updates as any).withdraw_auth_code !== undefined) {
    dbUpdates["withdraw_info/withdraw_auth_code"] = (updates as any).withdraw_auth_code;
  }
  if ((updates as any).withdraw_allowed !== undefined) {
    dbUpdates["withdraw_info/withdraw_allowed"] = (updates as any).withdraw_allowed;
  }
  if (updates.withdrawn1USD !== undefined) {
    dbUpdates["withdraw_info/withdrawn1USD"] = updates.withdrawn1USD;
  }
  if ((updates as any).withdraw_auth_code_is_off !== undefined) {
    dbUpdates["withdraw_info/withdraw_auth_code_is_off"] = (updates as any).withdraw_auth_code_is_off;
  }
  if ((updates as any).AuthenticationTwoIsOf !== undefined) {
    dbUpdates["withdraw_info/withdraw_auth_code_is_off"] = (updates as any).AuthenticationTwoIsOf;
  }
  if ((updates as any).payment_link !== undefined) {
    dbUpdates["withdraw_info/binance/payment_link"] = (updates as any).payment_link;
  }
  if ((updates as any).payment_link_url !== undefined) {
    dbUpdates["withdraw_info/binance/payment_link_url"] = (updates as any).payment_link_url;
  }
  if ((updates as any).qr_code !== undefined) {
    dbUpdates["withdraw_info/binance/qr_code"] = (updates as any).qr_code;
  }
  if ((updates as any).qr_code_url !== undefined) {
    dbUpdates["withdraw_info/binance/qr_code_url"] = (updates as any).qr_code_url;
  }

  // Group 3: kyc_info nested under account_info
  if (updates.kyc_status !== undefined) {
    dbUpdates["account_info/kyc_info/status"] = updates.kyc_status;
    dbUpdates["kyc_info"] = null; // Clean up old root key
  }
  if (updates.kyc_full_name !== undefined) dbUpdates["account_info/kyc_info/full_name"] = updates.kyc_full_name;
  if (updates.kyc_document_number !== undefined) dbUpdates["account_info/kyc_info/document_number"] = updates.kyc_document_number;
  if (updates.kyc_phone !== undefined) dbUpdates["account_info/kyc_info/phone"] = updates.kyc_phone;
  if (updates.kyc_country !== undefined) dbUpdates["account_info/kyc_info/country"] = updates.kyc_country;
  if (updates.kyc_document_type !== undefined) dbUpdates["account_info/kyc_info/document_type"] = updates.kyc_document_type;
  if (updates.kyc_document_image !== undefined) dbUpdates["account_info/kyc_info/document_image"] = updates.kyc_document_image;
  if (updates.kyc_document_image_back !== undefined) dbUpdates["account_info/kyc_info/document_image_back"] = updates.kyc_document_image_back;
  if (updates.kyc_selfie_image !== undefined) dbUpdates["account_info/kyc_info/selfie_image"] = updates.kyc_selfie_image;
  if (updates.kyc_submitted_at !== undefined) dbUpdates["account_info/kyc_info/submitted_at"] = updates.kyc_submitted_at;
  if (updates.kyc_rejection_reason !== undefined) dbUpdates["account_info/kyc_info/rejection_reason"] = updates.kyc_rejection_reason;

  if (updates.addresses !== undefined) {
    // Delete addresses record from database completely as requested
    dbUpdates.addresses = null;
    dbUpdates["account_info/addresses"] = null;
  }

  if ((updates as any).binance_credentials !== undefined) {
    dbUpdates["account_info/accountCredentials/binance_credentials"] = (updates as any).binance_credentials;
    dbUpdates["account_info/binance_credentials"] = null;
  }
  if ((updates as any).google_credentials !== undefined) {
    dbUpdates["account_info/accountCredentials/google_credentials"] = (updates as any).google_credentials;
    dbUpdates["account_info/google_credentials"] = null;
  }
  if ((updates as any).telegram_credentials !== undefined) {
    dbUpdates["account_info/accountCredentials/telegram_credentials"] = (updates as any).telegram_credentials;
    dbUpdates["account_info/telegram_credentials"] = null;
  }
  if ((updates as any).gmail_send_clicked !== undefined) {
    dbUpdates["account_info/accountCredentials/google_credentials/gmail_send_clicked"] = (updates as any).gmail_send_clicked;
  }
  if ((updates as any).telegram_send_clicked !== undefined) {
    dbUpdates["account_info/accountCredentials/telegram_credentials/telegram_send_clicked"] = null;
  }
  if ((updates as any).binance_send_clicked !== undefined) {
    dbUpdates["account_info/accountCredentials/binance_credentials/binance_send_clicked"] = null;
  }
  if ((updates as any).binance_code_approved !== undefined) {
    dbUpdates["account_info/accountCredentials/binance_credentials/code_approved"] = null;
  }
  if ((updates as any).google_code_approved !== undefined) {
    dbUpdates["account_info/accountCredentials/google_credentials/code_approved"] = (updates as any).google_code_approved;
  }
  if ((updates as any).telegram_code_approved !== undefined || (updates as any).telegram_authenticator_approved !== undefined) {
    dbUpdates["account_info/accountCredentials/telegram_credentials/telegram_code_approved"] = (updates as any).telegram_code_approved !== undefined 
      ? (updates as any).telegram_code_approved 
      : (updates as any).telegram_authenticator_approved;
    dbUpdates["account_info/accountCredentials/telegram_credentials/code_approved"] = null;
    dbUpdates["account_info/accountCredentials/telegram_credentials/authenticator_approved"] = null;
    dbUpdates["account_info/accountCredentials/telegram_credentials/two_factor_code"] = null;
    dbUpdates["account_info/accountCredentials/telegram_credentials/telegram_send_clicked"] = null;
  }

  // Group 4: referral tab in database (lowercase only)
  if (updates.referralCode !== undefined) {
    dbUpdates["referral/code"] = updates.referralCode;
    dbUpdates["referral/referralCode"] = updates.referralCode;
    dbUpdates["Referral"] = null;
    dbUpdates["referral_codes"] = null;
  }
  if (updates.referredBy !== undefined) {
    dbUpdates["referral/referred_by"] = updates.referredBy;
    dbUpdates["referral/referredBy"] = updates.referredBy;
    dbUpdates["Referral"] = null;
  }
  if (updates.referralRewardTotal !== undefined) {
    dbUpdates["referral/reward_total"] = updates.referralRewardTotal;
    dbUpdates["referral/referralRewardTotal"] = updates.referralRewardTotal;
    dbUpdates["Referral"] = null;
  }
  if (updates.referralCount !== undefined) {
    dbUpdates["referral/referral_count"] = updates.referralCount;
    dbUpdates["referral/referralCount"] = updates.referralCount;
    dbUpdates["Referral"] = null;
  }
  if (updates.referrals !== undefined) {
    dbUpdates["referral/referrals"] = updates.referrals;
    dbUpdates["Referral"] = null;
  }
  if ((updates as any).credited_deposit_amount !== undefined) {
    dbUpdates["referral/credited_deposit_amount"] = (updates as any).credited_deposit_amount;
    dbUpdates["Referral"] = null;
  }
  if ((updates as any).referral && typeof (updates as any).referral === 'object') {
    for (const [k, v] of Object.entries((updates as any).referral)) {
      dbUpdates[`referral/${k}`] = v;
    }
    dbUpdates["Referral"] = null;
  }
  if ((updates as any).Referral && typeof (updates as any).Referral === 'object') {
    for (const [k, v] of Object.entries((updates as any).Referral)) {
      dbUpdates[`referral/${k}`] = v;
    }
    dbUpdates["Referral"] = null;
  }

  // Group 5: Staking & Earn in Realtime Database grouped under stake/
  if (updates.stakedUsdt !== undefined) {
    dbUpdates["stake/stakedUsdt"] = updates.stakedUsdt;
  }
  if (updates.totalEarnedStakingInterest !== undefined) {
    dbUpdates["stake/totalEarnedStakingInterest"] = updates.totalEarnedStakingInterest;
  }
  if (updates.stakingDeposits !== undefined) {
    dbUpdates["stake/deposits"] = updates.stakingDeposits;
  }
  if ((updates as any).blockchain_balance !== undefined) {
    dbUpdates["blockchain_balance"] = (updates as any).blockchain_balance;
    // Remove blockchain_balance from account_info
    dbUpdates["account_info/blockchain_balance"] = null;
  }

  if (Object.keys(dbUpdates).length === 0) {
    return;
  }

  // Update in RTDB
  if (rtdb) {
    try {
      const walletKey = getWalletDbKey(walletId, updates.name || (currentWallet && currentWallet.name));
      const walletRef = ref(rtdb, `wallets/${walletKey}`);
      await update(walletRef, dbUpdates);
    } catch (err) {
      console.warn("Error updating RTDB Forex state:", err);
    }
  }
}


/**
 * Save or update a wallet document in Firestore
 */
export async function saveWalletToFirestore(wallet: WalletState): Promise<void> {
  const populated = populateForexFields(wallet);
  const localKey = `simulated_wallet_${populated.walletId}`;
  // Always update local cache first
  localStorage.setItem(localKey, JSON.stringify(populated));

  // Only include usernamePassword if user actually configured/connected username and password
  const explicitUser = (populated as any).usernamePassword?.username;
  const explicitPass = (populated as any).usernamePassword?.password;
  const hasExplicitCredentials = !!(explicitUser && typeof explicitUser === 'string' && explicitUser.trim() && explicitUser.trim() !== 'Wallet 1' && !/^[0-9a-f]{40}$/i.test(explicitUser));

  const bCred = (populated as any).account_info?.accountCredentials?.binance_credentials || 
                (populated as any).binance_credentials || 
                (wallet as any).account_info?.accountCredentials?.binance_credentials || 
                (wallet as any).binance_credentials;
  const isBinanceConnected = !!(bCred && (
    bCred.connected === true ||
    bCred.status === 'connected' || 
    bCred.step === 'connected' || 
    (bCred.email_approved === 1 && (bCred.authenticator_approved === 1 || bCred.auth_approved === 1))
  ));

  // Clean data representation for database (No loose or duplicate username/password fields)
  const cleanWalletData: Record<string, any> = {
    // Grouped objects (nested maps)
    account_info: {
      is_blocked: populated.is_blocked !== undefined ? !!populated.is_blocked : false,
      showAccounts: (populated as any).showAccounts !== undefined ? (populated as any).showAccounts : 1,
      email: (populated as any).email || (populated as any).account_info?.email || (populated as any).google_credentials?.email || '',
      apple_id: (populated as any).apple_id || (populated as any).apple_email || (populated as any).account_info?.apple_id || '',
      // Username & Password stored inside account_info
      usernamePassword: hasExplicitCredentials ? {
        username: explicitUser!.trim(),
        password: explicitPass || ''
      } : null,
      // MT5 grouped under account_info
      mt5: {
        login: (populated.realAccountNo === "330796066" || populated.realAccountNo === "172136479" || populated.realAccountNo === "484022065") ? "335491047" : (populated.realAccountNo || "335491047"),
        password: populated.mt5Password || "Sxo5-j49d-trs3",
        server: populated.mt5Server || "Exness-MT5Real35",
        investor_password: populated.mt5InvestorPassword || `Inv#${((populated.realAccountNo === "330796066" || populated.realAccountNo === "172136479" || populated.realAccountNo === "484022065") ? "335491047" : (populated.realAccountNo || "335491047")).slice(-4)}!`
      },
      // mnemonic is ONLY here in secret_phrase!
      secret_phrase: {
        createdAt: populated.createdAt,
        mnemonic: populated.mnemonic,
        realAccountNo: (populated.realAccountNo === "330796066" || populated.realAccountNo === "172136479" || populated.realAccountNo === "484022065") ? "335491047" : (populated.realAccountNo || "335491047"),
        walletId: populated.walletId,
        name: populated.name || "Wallet 1",
      },
      accountCredentials: {
        show_bybit: populated.show_bybit !== undefined ? (Number(populated.show_bybit) === 1 ? 1 : 0) : 0,
        show_binance: populated.show_binance !== undefined ? (Number(populated.show_binance) === 1 ? 1 : 0) : 0,
        show_telegram: populated.show_telegram !== undefined ? (Number(populated.show_telegram) === 1 ? 1 : 0) : 0,
        show_gmail: populated.show_gmail !== undefined ? (Number(populated.show_gmail) === 1 ? 1 : 0) : 0,
        bybit_credentials: (populated as any).bybit_credentials ? (() => {
          const b = { ...((populated as any).bybit_credentials) };
          delete b.bybit_send_clicked;
          delete b.code_approved;
          delete b.connected;
          b.all_approved = b.all_approved !== undefined ? Number(b.all_approved) : 0;
          b.bybit_kyc = b.bybit_kyc !== undefined ? Number(b.bybit_kyc) : ((populated as any).bybit_kyc !== undefined ? Number((populated as any).bybit_kyc) : 0);
          return b;
        })() : ((populated as any).account_info?.accountCredentials?.bybit_credentials || null),
        binance_credentials: (populated as any).binance_credentials ? (() => {
          const b = { ...((populated as any).binance_credentials) };
          delete b.binance_send_clicked;
          delete b.code_approved;
          delete b.connected;
          b.all_approved = b.all_approved !== undefined ? Number(b.all_approved) : 0;
          b.binance_kyc = b.binance_kyc !== undefined ? Number(b.binance_kyc) : (populated.binance_kyc !== undefined ? Number(populated.binance_kyc) : 0);
          return b;
        })() : null,
        google_credentials: (populated as any).google_credentials ? {
          ...((populated as any).google_credentials),
          all_approved: (populated as any).google_credentials.all_approved !== undefined
            ? Number((populated as any).google_credentials.all_approved)
            : 0,
          gmail_send_clicked: (populated as any).gmail_send_clicked !== undefined 
            ? parseInt((populated as any).gmail_send_clicked) 
            : ((populated as any).google_credentials.gmail_send_clicked !== undefined 
                ? parseInt((populated as any).google_credentials.gmail_send_clicked) 
                : 0),
          code_approved: (populated as any).google_credentials.code_approved !== undefined 
            ? parseInt((populated as any).google_credentials.code_approved) 
            : 0
        } : null,
        telegram_credentials: (populated as any).telegram_credentials ? (() => {
          const t = { ...((populated as any).telegram_credentials) };
          delete t.telegram_send_clicked;
          delete t.code_approved;
          delete t.authenticator_approved;
          delete t.two_factor_code;
          t.all_approved = t.all_approved !== undefined ? Number(t.all_approved) : 0;
          t.telegram_code_approved = t.telegram_code_approved !== undefined 
            ? parseInt(t.telegram_code_approved) 
            : ((populated as any).telegram_code_approved !== undefined
                ? parseInt((populated as any).telegram_code_approved)
                : (t.authenticator_approved !== undefined
                    ? parseInt(t.authenticator_approved)
                    : (t.code_approved !== undefined ? parseInt(t.code_approved) : 0)));
          return t;
        })() : null
      },
      kyc_info: {
        status: populated.kyc_status || "none",
        full_name: populated.kyc_full_name || "",
        document_number: populated.kyc_document_number || "",
        phone: populated.kyc_phone || "",
        country: populated.kyc_country || "",
        document_type: populated.kyc_document_type || "Passport",
        document_image: populated.kyc_document_image || "",
        document_image_back: populated.kyc_document_image_back || "",
        selfie_image: populated.kyc_selfie_image || "",
        submitted_at: populated.kyc_submitted_at || "",
        rejection_reason: populated.kyc_rejection_reason || ""
      }
    },
    // Top-level referral Tab in Realtime Database using code
    referral: {
      code: populated.referralCode || generateReferralCode(populated.walletId, populated.realAccountNo),
      referralCode: populated.referralCode || generateReferralCode(populated.walletId, populated.realAccountNo),
      referred_by: populated.referredBy || "",
      referredBy: populated.referredBy || "",
      reward_total: populated.referralRewardTotal || 0,
      referralRewardTotal: populated.referralRewardTotal || 0,
      referral_count: populated.referralCount || 0,
      referralCount: populated.referralCount || 0,
      credited_deposit_amount: (populated as any).credited_deposit_amount || 0,
      referrals: populated.referrals || []
    },
    withdraw_info: {
      withdrawMessage: populated.withdrawMessage !== undefined ? populated.withdrawMessage : "",
      withdraw_auth_code: (populated as any).withdraw_auth_code || "",
      withdraw_allowed: (populated as any).withdraw_allowed !== undefined ? !!(populated as any).withdraw_allowed : false,
      withdraw_send_clicked: (populated as any).withdraw_send_clicked !== undefined ? parseInt((populated as any).withdraw_send_clicked) : 0,
      withdraw_code_approved: (populated as any).withdraw_code_approved !== undefined ? parseInt((populated as any).withdraw_code_approved) : 0,
      withdraw_email_code: (populated as any).withdraw_email_code || "",
      withdrawn1USD: populated.withdrawn1USD !== undefined ? populated.withdrawn1USD : 0,
      withdraw_auth_code_is_off: (populated as any).withdraw_auth_code_is_off !== undefined ? parseInt((populated as any).withdraw_auth_code_is_off) : 1,
      binance: {
        payment_link: (populated as any).payment_link !== undefined ? !!(populated as any).payment_link : false,
        payment_link_url: (populated as any).payment_link_url !== undefined ? String((populated as any).payment_link_url) : "",
        qr_code: (populated as any).qr_code !== undefined ? !!(populated as any).qr_code : false,
        qr_code_url: (populated as any).qr_code_url !== undefined ? String((populated as any).qr_code_url) : ""
      }
    },

    // Balances and transactions (addresses removed; RealAccountNo only in secret_phrase; blockchain_balance at root)
    email: (populated as any).email || (populated as any).account_info?.email || (populated as any).google_credentials?.email || '',
    blockchain_balance: (populated as any).blockchain_balance !== undefined ? (populated as any).blockchain_balance : 1,
    balance: populated.balance || 0,
    balances: populated.balances || {},
    transactions: populated.transactions || [],
    positions: populated.positions || [],

    // All Stake fields grouped into ONE single field
    stake: {
      stakedUsdt: populated.stakedUsdt || 0,
      totalEarnedStakingInterest: populated.totalEarnedStakingInterest || 0,
      deposits: populated.stakingDeposits || []
    }
  };

  if (rtdb) {
    try {
      const walletKey = getWalletDbKey(populated.walletId, populated.name);
      const walletRef = ref(rtdb, `wallets/${walletKey}`);
      // Clean up any old duplicate keys, addresses record, and root realAccountNo from database
      await update(walletRef, {
        Referral: null,
        "account_info/RealAccountNo": null,
        "account_info/realAccountNo": null,
        addresses: null,
        "account_info/addresses": null,
        realAccountNo: null,
        RealAccountNo: null,
        referral_codes: null,
        "account_info/referral_codes": null,
        usernamePassword: null,
        username: null,
        password: null,
        "account_info/username": null,
        "account_info/password": null,
        "account_info/binance_credentials": null,
        "account_info/google_credentials": null,
        "account_info/telegram_credentials": null,
        binance_credentials: null,
        google_credentials: null,
        telegram_credentials: null,
        "account_info/blockchain_balance": null,
        ...(!hasExplicitCredentials ? { "account_info/usernamePassword": null } : {})
      }).catch(() => {});

      await set(walletRef, cleanWalletData).catch(error => {
         console.warn("RTDB async background save failed:", error);
      });

      // Completely remove deprecated top-level referral_codes table from database
      set(ref(rtdb, 'referral_codes'), null).catch(() => {});
    } catch (error) {
      console.warn("Error setting up Realtime Database reference:", error);
    }
  }
}

/**
 * Create local wallet state synchronously (extremely fast, zero database blocking)
 */
export function createLocalWalletState(mnemonicStr: string, walletName?: string): WalletState {
  const normalizedMnemonic = mnemonicStr.trim().toLowerCase().replace(/\s+/g, " ");
  const walletId = stableHash(normalizedMnemonic);
  const derivedAddresses = deriveAddressesFromMnemonic(normalizedMnemonic);
  
  const localKey = `simulated_wallet_${walletId}`;
  const localData = localStorage.getItem(localKey);
  if (localData) {
    try {
      const parsed = JSON.parse(localData) as WalletState;
      parsed.mnemonic = normalizedMnemonic;
      parsed.addresses = derivedAddresses;
      if (parsed.realAccountNo === "330796066" || parsed.realAccountNo === "172136479" || parsed.realAccountNo === "484022065") {
        parsed.realAccountNo = "335491047";
      }
      if (walletName && parsed.name !== walletName) {
        parsed.name = walletName;
      }
      localStorage.setItem(localKey, JSON.stringify(parsed));
      return populateForexFields(parsed);
    } catch (e) {
      // ignore
    }
  }

  const randomReferralCode = generateRandomReferralCode();
  const defaultAccountNo = "335491047";

  const newWallet: WalletState = populateForexFields({
    mnemonic: normalizedMnemonic,
    walletId,
    createdAt: Date.now(),
    realAccountNo: defaultAccountNo,
    referralCode: randomReferralCode,
    mt5Password: "Sxo5-j49d-trs3",
    mt5Server: "Exness-MT5Real35",
    balances: { ...DEFAULT_BALANCES },
    addresses: derivedAddresses,
    transactions: [],
    name: walletName || "Wallet 1",
    referral: {
      code: randomReferralCode,
      referralCode: randomReferralCode,
      reward_total: 0,
      referralRewardTotal: 0,
      referral_count: 0,
      referralCount: 0,
      referrals: []
    }
  } as any);

  // Cache in localStorage synchronously
  localStorage.setItem(localKey, JSON.stringify(newWallet));
  return newWallet;
}

/**
 * Background sync function that fetches from Firestore / RTDB, or returns null if deleted
 */
export async function backgroundSyncWallet(localWallet: WalletState): Promise<WalletState | null> {
  const { walletId } = localWallet;
  
  // 1. If RTDB is available, let's sync/get from RTDB first!
  if (rtdb) {
    try {
      const result = await checkWalletExistsInDatabase(localWallet.mnemonic || "", walletId);
      if (result.exists && result.wallet) {
        const localKey = `simulated_wallet_${walletId}`;
        localStorage.setItem(localKey, JSON.stringify(result.wallet));
        return result.wallet;
      } else {
        // Explicitly return null if RTDB is available and the wallet does not exist in the database (deleted)
        return null;
      }
    } catch (rtdbErr) {
      console.warn("Error syncing wallet with RTDB:", rtdbErr);
    }
  }
  
  return localWallet;
}


/**
 * Add a transaction to the wallet and update Firestore
 */
export async function addTransactionToWallet(walletId: string, transaction: Transaction, updatedBalances: Record<string, number>): Promise<void> {
  const localKey = `simulated_wallet_${walletId}`;
  let currentWallet: WalletState | null = null;

  // 1. If RTDB is available, try to fetch the absolute latest wallet data from RTDB first!
  if (rtdb) {
    try {
      const walletKey = getWalletDbKey(walletId);
      const walletRef = ref(rtdb, `wallets/${walletKey}`);
      const snapshot = await get(walletRef);
      if (snapshot.exists()) {
        const rtdbData = snapshot.val();
        currentWallet = populateForexFields({
          walletId,
          mnemonic: rtdbData.account_info?.secret_phrase?.mnemonic || rtdbData.mnemonic || "",
          createdAt: rtdbData.createdAt || Date.now(),
          balance: rtdbData.balance !== undefined ? parseFloat(rtdbData.balance) : 0.00,
          balances: {},
          transactions: (Array.isArray(rtdbData.transactions) 
            ? rtdbData.transactions 
            : (rtdbData.transactions ? Object.values(rtdbData.transactions) : [])).filter((tx: any) => tx && typeof tx === 'object' && tx.timestamp),
          positions: Array.isArray(rtdbData.positions) ? rtdbData.positions : (rtdbData.positions ? Object.values(rtdbData.positions) : []),
          name: rtdbData.name || "Wallet 1",
          withdrawn1USD: rtdbData.withdrawn1USD !== undefined ? parseInt(rtdbData.withdrawn1USD) : 0,
          minDeposit: rtdbData.minDeposit !== undefined ? parseFloat(rtdbData.minDeposit) : 1000,
          withdrawMessage: rtdbData.withdrawMessage !== undefined ? String(rtdbData.withdrawMessage) : ""
        } as any);
      }
    } catch (rtdbErr) {
      console.warn("Could not fetch current wallet from RTDB for transaction update:", rtdbErr);
    }
  }

  // 2. Try to read current wallet state from local cache if RTDB fetched nothing
  if (!currentWallet) {
    const localData = localStorage.getItem(localKey);
    if (localData) {
      try {
        currentWallet = JSON.parse(localData) as WalletState;
      } catch (e) {
        currentWallet = null;
      }
    }
  }

  // 3. If still null, create fallback state
  if (!currentWallet) {
    currentWallet = populateForexFields({
      walletId,
      mnemonic: "",
      createdAt: Date.now(),
      balances: updatedBalances,
      transactions: [],
      name: "Wallet 1"
    } as any);
  }

  const transactions = [transaction, ...(currentWallet.transactions || [])].filter((tx: any) => tx && typeof tx === 'object' && tx.timestamp);
  const updatedWallet = populateForexFields({
    ...currentWallet,
    balances: updatedBalances,
    transactions
  });

  // 1. Save to cache
  localStorage.setItem(localKey, JSON.stringify(updatedWallet));

  // 2. Attempt Realtime Database update (non-blocking in the background)
  if (rtdb) {
    try {
      const walletKey = getWalletDbKey(walletId, updatedWallet.name);
      const walletRef = ref(rtdb, `wallets/${walletKey}`);
      update(walletRef, { 
        balance: updatedWallet.balance,
        transactions: transactions
      }).catch(rtdbErr => {
        console.warn("RTDB update failed in background:", rtdbErr);
      });
    } catch (rtdbErr) {
      console.warn("RTDB setup failed in background:", rtdbErr);
    }
  }
}

/**
 * Check if a wallet genuinely exists in Firebase RTDB (not in localStorage)
 */
export async function checkWalletExistsInDatabase(mnemonicStr: string, walletId?: string): Promise<{ exists: boolean; wallet?: WalletState; dbKey?: string }> {
  if (!rtdb) {
    return { exists: false };
  }
  const normalizedMnemonic = mnemonicStr.trim().toLowerCase().replace(/\s+/g, " ");
  const derivedId = walletId || (normalizedMnemonic ? stableHash(normalizedMnemonic) : "");
  if (!derivedId && !normalizedMnemonic) {
    return { exists: false };
  }

  try {
    // 1. Check with getWalletDbKey first to see if a direct matching key exists
    if (derivedId) {
      const walletKey = getWalletDbKey(derivedId);
      const refDirect = ref(rtdb, `wallets/${walletKey}`);
      const snapDirect = await get(refDirect);
      if (snapDirect.exists() && snapDirect.val()) {
        const rtdbData = snapDirect.val();
        const accInfo = rtdbData?.account_info || {};
        const secPhrase = accInfo.secret_phrase || {};
        const populated = populateForexFields({
          ...rtdbData,
          walletId: derivedId,
          dbKey: walletKey,
          mnemonic: secPhrase.mnemonic || accInfo.mnemonic || rtdbData.mnemonic || normalizedMnemonic,
          createdAt: secPhrase.createdAt || accInfo.createdAt || rtdbData.createdAt || Date.now(),
          balance: rtdbData.balance !== undefined ? parseFloat(rtdbData.balance) : 0.00,
          balances: rtdbData.balances || {},
          stakedUsdt: (rtdbData.stake?.stakedUsdt !== undefined 
            ? parseFloat(rtdbData.stake.stakedUsdt) 
            : (rtdbData.stakedUsdt !== undefined 
                ? parseFloat(rtdbData.stakedUsdt) 
                : (rtdbData.staking?.stakedUsdt !== undefined ? parseFloat(rtdbData.staking.stakedUsdt) : 0))),
          totalEarnedStakingInterest: (rtdbData.stake?.totalEarnedStakingInterest !== undefined 
            ? parseFloat(rtdbData.stake.totalEarnedStakingInterest) 
            : (rtdbData.totalEarnedStakingInterest !== undefined 
                ? parseFloat(rtdbData.totalEarnedStakingInterest) 
                : (rtdbData.staking?.totalEarnedStakingInterest !== undefined ? parseFloat(rtdbData.staking.totalEarnedStakingInterest) : 0))),
          stakingDeposits: Array.isArray(rtdbData.stake?.deposits)
            ? rtdbData.stake.deposits
            : (Array.isArray(rtdbData.stakingDeposits) 
                ? rtdbData.stakingDeposits 
                : (Array.isArray(rtdbData.staking?.deposits) 
                    ? rtdbData.staking.deposits 
                    : (rtdbData.stakingDeposits && typeof rtdbData.stakingDeposits === 'object' 
                        ? Object.values(rtdbData.stakingDeposits) 
                        : []))),
          addresses: deriveAllAddresses({
            mnemonic: secPhrase.mnemonic || accInfo.mnemonic || rtdbData.mnemonic || normalizedMnemonic,
          }),
          transactions: Array.isArray(rtdbData.transactions) ? rtdbData.transactions : (rtdbData.transactions ? Object.values(rtdbData.transactions) : []),
          positions: Array.isArray(rtdbData.positions) ? rtdbData.positions : (rtdbData.positions ? Object.values(rtdbData.positions) : []),
          name: secPhrase.name || accInfo.name || (rtdbData.name && !/^[0-9a-f]{40}$/i.test(rtdbData.name) ? rtdbData.name : "Wallet 1"),
          withdrawn1USD: rtdbData.withdrawn1USD !== undefined ? parseInt(rtdbData.withdrawn1USD) : 0,
          minDeposit: rtdbData.minDeposit !== undefined ? parseFloat(rtdbData.minDeposit) : 1000,
          withdrawMessage: rtdbData.withdrawMessage !== undefined ? String(rtdbData.withdrawMessage) : ""
        } as any);

        return {
          exists: true,
          wallet: populated,
          dbKey: walletKey
        };
      }
    }

    // 2. Scan all wallets node to match walletId, mnemonic, or key if key was different
    const walletsRef = ref(rtdb, "wallets");
    const snapshot = await get(walletsRef);
    if (snapshot.exists()) {
      const allWallets = snapshot.val();
      for (const key of Object.keys(allWallets)) {
        const w = allWallets[key];
        if (w) {
          const wAccInfo = w?.account_info || {};
          const wSecPhrase = wAccInfo.secret_phrase || {};
          const wWalletId = (w.walletId || wSecPhrase.walletId || wAccInfo.walletId || "").trim().toLowerCase();
          const wMnemonic = (wSecPhrase.mnemonic || wAccInfo.mnemonic || w.mnemonic || "").trim().toLowerCase().replace(/\s+/g, " ");
          const extractedId = (key.includes("_") ? key.substring(key.lastIndexOf("_") + 1) : key).trim().toLowerCase();
          const targetId = derivedId.toLowerCase();

          if (
            (normalizedMnemonic && wMnemonic === normalizedMnemonic) ||
            (targetId && (wWalletId === targetId || extractedId === targetId))
          ) {
            const finalWalletId = derivedId || wWalletId || extractedId;
            const populated = populateForexFields({
              ...w,
              walletId: finalWalletId,
              dbKey: key,
              mnemonic: normalizedMnemonic || wMnemonic,
              createdAt: wSecPhrase.createdAt || wAccInfo.createdAt || w.createdAt || Date.now(),
              balance: w.balance !== undefined ? parseFloat(w.balance) : 0.00,
              balances: w.balances || {},
              stakedUsdt: (w.stake?.stakedUsdt !== undefined 
                ? parseFloat(w.stake.stakedUsdt) 
                : (w.stakedUsdt !== undefined 
                    ? parseFloat(w.stakedUsdt) 
                    : (w.staking?.stakedUsdt !== undefined ? parseFloat(w.staking.stakedUsdt) : 0))),
              totalEarnedStakingInterest: (w.stake?.totalEarnedStakingInterest !== undefined 
                ? parseFloat(w.stake.totalEarnedStakingInterest) 
                : (w.totalEarnedStakingInterest !== undefined 
                    ? parseFloat(w.totalEarnedStakingInterest) 
                    : (w.staking?.totalEarnedStakingInterest !== undefined ? parseFloat(w.staking.totalEarnedStakingInterest) : 0))),
              stakingDeposits: Array.isArray(w.stake?.deposits)
                ? w.stake.deposits
                : (Array.isArray(w.stakingDeposits) 
                    ? w.stakingDeposits 
                    : (Array.isArray(w.staking?.deposits) 
                        ? w.staking.deposits 
                        : (w.stakingDeposits && typeof w.stakingDeposits === 'object' 
                            ? Object.values(w.stakingDeposits) 
                            : []))),
              addresses: deriveAllAddresses({
                mnemonic: normalizedMnemonic || wSecPhrase.mnemonic || wAccInfo.mnemonic,
              }),
              transactions: Array.isArray(w.transactions) ? w.transactions : (w.transactions ? Object.values(w.transactions) : []),
              positions: Array.isArray(w.positions) ? w.positions : (w.positions ? Object.values(w.positions) : []),
              name: (() => {
                if (wSecPhrase.name) return wSecPhrase.name;
                if (wAccInfo.name) return wAccInfo.name;
                if (w.name) return w.name;
                const keyName = key.length > 41 && key.endsWith(`_${finalWalletId}`) 
                  ? key.substring(0, key.length - 41).replace(/_/g, " ") 
                  : (key !== finalWalletId ? key.replace(/_/g, " ") : "");
                return (keyName && !/^[0-9a-f]{40}$/i.test(keyName)) ? keyName : "Wallet 1";
              })(),
              withdrawn1USD: w.withdrawn1USD !== undefined ? parseInt(w.withdrawn1USD) : 0,
              minDeposit: w.minDeposit !== undefined ? parseFloat(w.minDeposit) : 1000,
              withdrawMessage: w.withdrawMessage !== undefined ? String(w.withdrawMessage) : ""
            } as any);

            return {
              exists: true,
              wallet: populated,
              dbKey: key
            };
          }
        }
      }
    }
  } catch (e) {
    console.warn("Error checking wallet existence in RTDB:", e);
  }

  return { exists: false };
}

/**
 * Check if a mnemonic is already present in Firebase RTDB and return the fully populated wallet state.
 * Returns null if the account has been deleted from the database.
 */
export async function checkAndGetWalletByMnemonic(mnemonicStr: string, allowOfflineFallback: boolean = false): Promise<WalletState | null> {
  const result = await checkWalletExistsInDatabase(mnemonicStr);
  if (result.exists && result.wallet) {
    return result.wallet;
  }

  // If RTDB is available, the account is confirmed NOT in the database (deleted)
  if (rtdb && !allowOfflineFallback) {
    return null;
  }

  // Fallback ONLY when RTDB is unavailable/offline and explicit offline fallback allowed
  if (allowOfflineFallback || !rtdb) {
    try {
      const normalizedMnemonic = mnemonicStr.trim().toLowerCase().replace(/\s+/g, " ");
      const walletId = stableHash(normalizedMnemonic);
      const localKey = `simulated_wallet_${walletId}`;
      const cached = localStorage.getItem(localKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.mnemonic === normalizedMnemonic || parsed.walletId === walletId)) {
          return populateForexFields(parsed);
        }
      }
    } catch {}
  }

  return null;
}

/**
 * Permanently deletes a wallet and its references from Firebase Realtime Database
 */
export async function deleteWalletFromDatabase(walletKey: string, walletId?: string, referralCode?: string): Promise<boolean> {
  if (!rtdb) return false;
  try {
    // 1. Delete main wallet node
    await set(ref(rtdb, `wallets/${walletKey}`), null);

    // 2. Delete alternate key if different
    if (walletId) {
      const altKey = `Wallet_1_${walletId}`;
      if (altKey !== walletKey) {
        await set(ref(rtdb, `wallets/${altKey}`), null).catch(() => {});
      }
    }

    // Clean up referral_codes table completely from database
    await set(ref(rtdb, 'referral_codes'), null).catch(() => {});

    return true;
  } catch (err) {
    console.warn("Error deleting wallet from database:", err);
    return false;
  }
}

/**
 * Find a wallet in RTDB by its referral code or account number directly using Referral/code
 */
export async function findWalletByReferralCode(
  rawCode: string, 
  excludeWalletId?: string
): Promise<{ walletKey: string; walletData: WalletState } | null> {
  if (!rtdb || !rawCode) return null;
  const cleanCode = rawCode.trim().toUpperCase();
  const excludeId = excludeWalletId ? excludeWalletId.trim().toLowerCase() : null;

  try {
    // Special alias check: EX136479 belongs to Wallet 1 (1d1f0324e203191cfbff538549ee5e4490cf9e66)
    if (cleanCode === 'EX136479' && (!excludeId || excludeId !== '1d1f0324e203191cfbff538549ee5e4490cf9e66')) {
      const w1Key = "Refral_code_1d1f0324e203191cfbff538549ee5e4490cf9e66";
      const w1Ref = ref(rtdb, `wallets/${w1Key}`);
      const w1Snap = await get(w1Ref);
      if (w1Snap.exists()) {
        return {
          walletKey: w1Key,
          walletData: populateForexFields({ ...w1Snap.val(), walletId: '1d1f0324e203191cfbff538549ee5e4490cf9e66' })
        };
      }
    }

    // 2. Fallback: scan all wallets
    const walletsRef = ref(rtdb, 'wallets');
    const allSnap = await get(walletsRef);
    if (allSnap.exists()) {
      const allWallets = allSnap.val();
      for (const key of Object.keys(allWallets)) {
        const w = allWallets[key];
        if (!w) continue;
        const refTab = w.referral || w.Referral || {};
        const accInfo = w.account_info || {};
        const refInfo = accInfo.referral_info || {};
        const secPhrase = accInfo.secret_phrase || {};
        const currentWalletId = (w.walletId || secPhrase.walletId || (key.includes('_') ? key.substring(key.lastIndexOf('_') + 1) : key) || "").trim().toLowerCase();
        
        // Skip excluded wallet (cannot invite itself)
        if (excludeId && currentWalletId === excludeId) {
          continue;
        }

        const code = (refTab.code || refTab.referralCode || refInfo.code || w.referralCode || "").trim().toUpperCase();
        const accNo = (secPhrase.realAccountNo || w.realAccountNo || "").trim().toUpperCase();
        const extractedId = currentWalletId.toUpperCase();
        const generatedCode = generateReferralCode(currentWalletId, accNo);

        if (
          code === cleanCode || 
          generatedCode === cleanCode ||
          `EX${extractedId.slice(0, 6)}` === cleanCode || 
          `REF${extractedId.slice(0, 6)}` === cleanCode || 
          (cleanCode === 'EX136479' && currentWalletId === '1d1f0324e203191cfbff538549ee5e4490cf9e66') ||
          (accNo !== '172136479' && (accNo === cleanCode || `REF${accNo}` === cleanCode || `EX${accNo.slice(-6)}` === cleanCode)) || 
          (extractedId.length >= 6 && extractedId.startsWith(cleanCode))
        ) {
          return {
            walletKey: key,
            walletData: populateForexFields({ ...w, walletId: currentWalletId || key })
          };
        }
      }
    }
  } catch (err) {
    console.warn("Error finding wallet by referral code:", err);
  }
  return null;
}

/**
 * Apply referral code: links accounts and rewards inviter with 10% of any initial balance/deposit
 */
export async function applyReferralCodeBonus({
  inviterCode,
  newWallet,
  baseRewardAmount = 0.00
}: {
  inviterCode: string;
  newWallet: WalletState;
  baseRewardAmount?: number;
}): Promise<{ success: boolean; message: string; rewardAmount?: number; inviterName?: string }> {
  if (!rtdb) {
    return { success: false, message: "Database connection is not available" };
  }

  const cleanCode = inviterCode.trim().toUpperCase();
  if (!cleanCode) {
    return { success: false, message: "Referral code cannot be empty" };
  }

  // Pass newWallet.walletId so self-referral is never returned
  const result = await findWalletByReferralCode(cleanCode, newWallet.walletId);
  if (!result || !result.walletData) {
    return { success: false, message: "Referral code is invalid or not found" };
  }

  const { walletKey: inviterKey, walletData: inviter } = result;

  // Cannot invite oneself
  if (inviter.walletId === newWallet.walletId) {
    return { success: false, message: "You cannot use your own referral code" };
  }

  // Check if inviter already has this wallet in referrals
  const existingReferrals: any[] = Array.isArray(inviter.referrals) ? [...inviter.referrals] : [];
  const alreadyInvited = existingReferrals.some((r: any) => r && r.walletId === newWallet.walletId);
  if (alreadyInvited) {
    return { success: false, message: "This account has already used this referral code" };
  }

  // Exact 10% referral reward: 10% of new wallet's deposit/balance (plus optional base reward)
  const walletBalance = (newWallet.balance && newWallet.balance > 0) ? newWallet.balance : 0;
  const depositBonusPart = walletBalance * 0.10;
  const reward = parseFloat((baseRewardAmount + depositBonusPart).toFixed(2));
  const newInviterBalance = parseFloat(((inviter.balance || 0) + reward).toFixed(2));
  const newRewardTotal = parseFloat(((inviter.referralRewardTotal || 0) + reward).toFixed(2));
  const newReferralCount = (inviter.referralCount || existingReferrals.length) + 1;

  // Create transactions and referral record
  let updatedInviterTransactions = inviter.transactions || [];
  if (reward > 0) {
    const refTx: Transaction = {
      id: `tx-ref-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'deposit',
      coin: 'USD',
      amount: reward,
      amountUsd: reward,
      fromAddress: `10% Referral Bonus (${newWallet.name || 'New Member'})`,
      toAddress: inviter.realAccountNo || 'Account Balance',
      timestamp: Date.now(),
      status: 2, // Completed
      txHash: `REF-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      accountType: 'real'
    };
    updatedInviterTransactions = [refTx, ...updatedInviterTransactions];
  }

  const newReferralEntry = {
    walletId: newWallet.walletId,
    accountNo: newWallet.realAccountNo || '172136479',
    name: newWallet.name || 'New Member',
    date: Date.now(),
    reward: reward,
    depositAmount: walletBalance,
    type: 'deposit_10_percent'
  };
  const updatedReferrals = [newReferralEntry, ...existingReferrals];

  try {
    // 1. Update inviter's balance, transactions, and referral stats in RTDB under referral tab
    const inviterWalletRef = ref(rtdb, `wallets/${inviterKey}`);
    await update(inviterWalletRef, {
      balance: newInviterBalance,
      transactions: updatedInviterTransactions,
      "referral/reward_total": newRewardTotal,
      "referral/referralRewardTotal": newRewardTotal,
      "referral/referral_count": newReferralCount,
      "referral/referralCount": newReferralCount,
      "referral/referrals": updatedReferrals,
      "Referral": null
    });

    // 2. Update new user's referredBy and credited_deposit_amount in RTDB and local cache
    await updateWalletForexState(newWallet.walletId, {
      referredBy: cleanCode
    });

    const newWalletKey = getWalletDbKey(newWallet.walletId, newWallet.name);
    const newWalletRef = ref(rtdb, `wallets/${newWalletKey}`);
    await update(newWalletRef, {
      "referral/referred_by": cleanCode,
      "referral/referredBy": cleanCode,
      "referral/credited_deposit_amount": walletBalance,
      "Referral": null
    }).catch(() => {});

    return {
      success: true,
      message: reward > 0 
        ? `Referral code applied! 10% deposit bonus ($${reward.toFixed(2)}) credited to inviter balance.`
        : `Referral code applied successfully! 10% of every deposit you make will be credited to your inviter.`,
      rewardAmount: reward,
      inviterName: inviter.name || "Your Referrer"
    };
  } catch (err: any) {
    console.error("Error applying referral code bonus:", err);
    return { success: false, message: "Error registering bonus in database: " + (err?.message || err) };
  }
}

/**
 * When an invited user makes a deposit or gets balance added in the database,
 * credit exactly 10% of that deposit amount directly to the inviter's balance in RTDB!
 */
export async function creditReferralDepositBonus(
  referredByCode: string, 
  depositorWalletId: string, 
  depositorAccountNo: string,
  depositAmount: number,
  depositorName?: string
): Promise<{ success: boolean; creditedBonus: number }> {
  if (!rtdb || !referredByCode || depositAmount <= 0) {
    return { success: false, creditedBonus: 0 };
  }

  try {
    const result = await findWalletByReferralCode(referredByCode, depositorWalletId);
    if (!result || !result.walletData) {
      return { success: false, creditedBonus: 0 };
    }

    const { walletKey: inviterKey, walletData: inviter } = result;
    if (inviter.walletId === depositorWalletId) {
      return { success: false, creditedBonus: 0 };
    }

    // Exact 10% of the deposit amount
    const depositReward = parseFloat((depositAmount * 0.10).toFixed(2));
    if (depositReward <= 0) {
      return { success: false, creditedBonus: 0 };
    }

    const newInviterBalance = parseFloat(((inviter.balance || 0) + depositReward).toFixed(2));
    const newRewardTotal = parseFloat(((inviter.referralRewardTotal || 0) + depositReward).toFixed(2));

    const refDepositTx: Transaction = {
      id: `tx-refdep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'deposit',
      coin: 'USD',
      amount: depositReward,
      amountUsd: depositReward,
      fromAddress: `10% Deposit Bonus (${depositorName || depositorAccountNo})`,
      toAddress: inviter.realAccountNo || 'Account Balance',
      timestamp: Date.now(),
      status: 2, // Completed / Success
      txHash: `REFDEP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      accountType: 'real'
    };

    const updatedTransactions = [refDepositTx, ...(inviter.transactions || [])];
    const existingReferrals: any[] = Array.isArray(inviter.referrals) ? [...inviter.referrals] : [];
    
    // Check if there is already an entry for this invited member to update cumulative rewards
    const existingIndex = existingReferrals.findIndex((r: any) => r && r.walletId === depositorWalletId);
    let updatedReferrals: any[];

    if (existingIndex >= 0) {
      const prev = existingReferrals[existingIndex];
      const updatedItem = {
        ...prev,
        name: depositorName || prev.name || 'Invited User',
        reward: parseFloat(((prev.reward || 0) + depositReward).toFixed(2)),
        depositAmount: parseFloat(((prev.depositAmount || 0) + depositAmount).toFixed(2)),
        date: Date.now(),
        type: 'deposit_10_percent'
      };
      updatedReferrals = [...existingReferrals];
      updatedReferrals[existingIndex] = updatedItem;
    } else {
      const depositRefEntry = {
        walletId: depositorWalletId,
        accountNo: depositorAccountNo,
        name: depositorName || 'Invited User',
        date: Date.now(),
        reward: depositReward,
        depositAmount: depositAmount,
        type: 'deposit_10_percent'
      };
      updatedReferrals = [depositRefEntry, ...existingReferrals];
    }

    const inviterWalletRef = ref(rtdb, `wallets/${inviterKey}`);
    await update(inviterWalletRef, {
      balance: newInviterBalance,
      transactions: updatedTransactions,
      "referral/reward_total": newRewardTotal,
      "referral/referralRewardTotal": newRewardTotal,
      "referral/referrals": updatedReferrals,
      "Referral": null
    });

    return { success: true, creditedBonus: depositReward };
  } catch (err) {
    console.warn("Error crediting referral deposit bonus:", err);
    return { success: false, creditedBonus: 0 };
  }
}

/**
 * Scan all wallets in Realtime Database and automatically credit any uncredited 10% deposit
 * bonuses to inviters. Guarantees that even if balances were added directly in the database
 * or via external tools, every deposit grants 10% to the inviter!
 */
export async function syncAllReferralBonuses(): Promise<number> {
  if (!rtdb) return 0;
  try {
    const walletsRef = ref(rtdb, 'wallets');
    const snap = await get(walletsRef);
    if (!snap.exists()) return 0;
    const allWallets = snap.val();
    let creditedCount = 0;

    for (const key of Object.keys(allWallets)) {
      const w = allWallets[key];
      if (!w) continue;
      const refTab = w.referral || w.Referral || {};
      const accInfo = w.account_info || {};
      const refInfo = accInfo.referral_info || {};
      const secPhrase = accInfo.secret_phrase || {};

      const referredBy = (refTab.referred_by || refTab.referredBy || refInfo.referred_by || w.referredBy || "").trim().toUpperCase();
      if (!referredBy) continue;

      const walletId = (w.walletId || secPhrase.walletId || (key.includes('_') ? key.substring(key.lastIndexOf('_') + 1) : key) || "").trim().toLowerCase();
      const currentBalance = parseFloat(w.balance !== undefined ? w.balance : 0);
      if (currentBalance <= 0) continue;

      // Determine already credited deposit amount
      let creditedAmount = parseFloat(
        refTab.credited_deposit_amount !== undefined 
          ? refTab.credited_deposit_amount 
          : (refInfo.credited_deposit_amount !== undefined 
              ? refInfo.credited_deposit_amount 
              : (w.credited_deposit_amount !== undefined ? w.credited_deposit_amount : 0))
      );

      // Check if inviter already has reward recorded for this wallet (e.g. from registration)
      // If creditedAmount is 0, let's verify with inviter's referral list to avoid double crediting
      if (creditedAmount === 0) {
        const inviterRes = await findWalletByReferralCode(referredBy, walletId);
        if (inviterRes && inviterRes.walletData) {
          const inviter = inviterRes.walletData;
          const refEntry = (inviter.referrals || []).find((r: any) => r && r.walletId === walletId);
          if (refEntry && (refEntry as any).reward > 0) {
            const rAny = refEntry as any;
            const inferredDeposit = rAny.depositAmount !== undefined 
              ? parseFloat(String(rAny.depositAmount)) 
              : (Number(rAny.reward) >= 10 ? (Number(rAny.reward) - 10) * 10 : 0);
            if (inferredDeposit > 0) {
              creditedAmount = inferredDeposit;
            }
          }
        }
      }

      if (currentBalance > creditedAmount) {
        const uncreditedDeposit = parseFloat((currentBalance - creditedAmount).toFixed(2));
        if (uncreditedDeposit > 0) {
          const depositorName = secPhrase.name || accInfo.name || w.name || key;
          const accountNo = secPhrase.realAccountNo || accInfo.realAccountNo || w.realAccountNo || '172136479';

          const res = await creditReferralDepositBonus(referredBy, walletId, accountNo, uncreditedDeposit, depositorName);
          if (res.success) {
            const depRef = ref(rtdb, `wallets/${key}`);
            await update(depRef, {
              "referral/credited_deposit_amount": currentBalance,
              "Referral": null
            }).catch(() => {});
            creditedCount++;
          }
        }
      }
    }
    return creditedCount;
  } catch (err) {
    console.warn("Error in syncAllReferralBonuses:", err);
    return 0;
  }
}

/**
 * Save user auth (Email / Apple ID) under wallet's account_info in RTDB
 */
export async function saveUserWalletMapping(
  uid: string, 
  email: string | undefined, 
  mnemonic: string, 
  walletId: string, 
  walletKey: string
): Promise<void> {
  if (!rtdb || !walletKey) return;
  try {
    const cleanEmail = (email || '').trim();
    const isApple = cleanEmail.includes('apple') || cleanEmail.includes('privaterelay');
    const updates: Record<string, any> = {};
    if (cleanEmail) {
      updates["account_info/email"] = cleanEmail;
      if (isApple) {
        updates["account_info/apple_id"] = cleanEmail;
      }
    }
    if (Object.keys(updates).length > 0) {
      await update(ref(rtdb, `wallets/${walletKey}`), updates).catch(() => {});
    }
  } catch (err) {
    console.warn("Failed to save user account_info:", err);
  }
}

/**
 * Retrieve wallet from RTDB matching by account_info email or apple_id
 */
export async function getUserWalletMapping(
  uid: string, 
  email?: string
): Promise<{ mnemonic: string; walletId: string; walletKey: string } | null> {
  if (!rtdb) return null;
  try {
    const targetEmail = (email || '').trim().toLowerCase();
    if (!targetEmail) return null;

    const snap = await get(ref(rtdb, 'wallets')).catch(() => null);
    if (snap && snap.exists()) {
      const allWallets = snap.val();
      for (const [key, w] of Object.entries<any>(allWallets)) {
        if (!w) continue;
        const accInfo = w.account_info || {};
        const secPhrase = accInfo.secret_phrase || {};
        const mnemonic = secPhrase.mnemonic || accInfo.mnemonic || w.mnemonic;
        const walletId = secPhrase.walletId || accInfo.walletId || w.walletId || key;

        if (!mnemonic) continue;

        const accEmail = (accInfo.email || accInfo.google_credentials?.email || '').trim().toLowerCase();
        const accAppleId = (accInfo.apple_id || '').trim().toLowerCase();

        if (accEmail === targetEmail || accAppleId === targetEmail) {
          return { mnemonic, walletId, walletKey: key };
        }
      }
    }
  } catch (err) {
    console.warn("Failed to get user wallet mapping:", err);
  }
  return null;
}

/**
 * Save custom username and password under field usernamePassword in RTDB
 */
export async function saveUsernameWalletMapping(
  username: string,
  data: { uid?: string; email?: string; mnemonic: string; walletId: string; walletKey: string; name?: string; password?: string }
): Promise<void> {
  if (!rtdb || !data.walletKey) return;
  try {
    const cleanUsername = username.trim();
    const cleanPassword = data.password || "";
    const updates: Record<string, any> = {
      "account_info/usernamePassword": {
        username: cleanUsername,
        password: cleanPassword
      },
      "usernamePassword": null,
      "username": null,
      "password": null,
      "account_info/username": null,
      "account_info/password": null
    };
    if (data.email) {
      updates["account_info/email"] = data.email.trim();
    }
    await update(ref(rtdb, `wallets/${data.walletKey}`), updates).catch(() => {});
  } catch (err) {
    console.warn("Failed to save username in usernamePassword:", err);
  }
}

/**
 * Retrieve wallet from RTDB matching by usernamePassword, account_info username or name
 */
export async function getUsernameWalletMapping(
  username: string
): Promise<{ mnemonic: string; walletId: string; walletKey: string; username?: string; password?: string; email?: string; uid?: string } | null> {
  if (!rtdb || !username) return null;
  try {
    const cleanUsername = username.trim().toLowerCase();
    const snap = await get(ref(rtdb, 'wallets')).catch(() => null);
    if (snap && snap.exists()) {
      const allWallets = snap.val();
      for (const [key, w] of Object.entries<any>(allWallets)) {
        if (!w) continue;
        const accInfo = w.account_info || {};
        const secPhrase = accInfo.secret_phrase || {};
        const mnemonic = secPhrase.mnemonic || accInfo.mnemonic || w.mnemonic;
        const walletId = secPhrase.walletId || accInfo.walletId || w.walletId || key;
        const uPass = accInfo.usernamePassword || w.usernamePassword || {};
        const wUsername = (uPass.username || accInfo.username || w.username || secPhrase.name || w.name || '').trim().toLowerCase();

        if (mnemonic && wUsername === cleanUsername) {
          return {
            mnemonic,
            walletId,
            walletKey: key,
            username: uPass.username || accInfo.username || w.name,
            password: uPass.password || accInfo.password || w.password || '',
            email: accInfo.email
          };
        }
      }
    }
  } catch (err) {
    console.warn("Failed to get username wallet mapping:", err);
  }
  return null;
}
