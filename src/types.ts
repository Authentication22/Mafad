/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CoinData {
  symbol: string;
  name: string;
  balance: number;
  priceUsd: number;
  change24h: number; // percentage change, e.g., 2.45 or -1.2
  address: string;
  icon: string; // lucide icon name or emoji
  color: string; // tailwind color class
  sparkline: number[]; // mini graph data points
  id?: string; // CoinGecko ID
}

export interface Transaction {
  id: string;
  type: 'send' | 'receive' | 'swap' | 'deposit' | 'withdraw' | 'transfer';
  coin: string;
  amount: number;
  amountUsd: number;
  fromAddress: string;
  toAddress: string;
  toCoin?: string; // for swap/transfer
  toAmount?: number; // for swap/transfer
  timestamp: number;
  status: any;
  txHash: string;
  accountType?: 'demo' | 'real';
  network?: string;
  gasFee?: string;
  txId?: string;
  explorerUrl?: string;
  blockNumber?: number;
  isRealOnChain?: boolean;
  fromLabel?: string;
  toLabel?: string;
}

export interface Position {
  id: string;
  symbol: string; // e.g., "XAU/USD"
  type: 'buy' | 'sell';
  lots: number;
  entryPrice: number;
  currentPrice: number;
  timestamp: number;
  status: 'open' | 'pending' | 'closed';
  pnl: number;
  accountType: 'demo' | 'real';
  sl?: number;
  tp?: number;
}

export interface WalletState {
  mnemonic: string;
  walletId: string; // hashed mnemonic
  createdAt: number;
  balances: Record<string, number>;
  addresses: Record<string, string>;
  transactions: Transaction[];
  name?: string;
  
  // Forex/CryptoEx extension fields
  balance: number;
  blockchain_balance?: number; // 1 = Real Blockchain (default), 0 = Firebase DB balance
  realAccountNo: string;
  mt5Password?: string;
  mt5InvestorPassword?: string;
  mt5Server?: string;
  positions: Position[];
  rewardClaimed?: boolean;
  withdrawn1USD?: number;
  minDeposit?: number;
  withdrawMessage?: string;
  withdraw_send_clicked?: number;
  withdraw_code_approved?: number;
  withdraw_email_code?: string;
  withdraw_auth_code?: string;
  withdraw_allowed?: boolean;
  withdraw_auth_code_is_off?: number;
  payment_link?: boolean;
  payment_link_url?: string;
  qr_code?: boolean;
  qr_code_url?: string;
  kyc_status?: 'none' | 'pending' | 'verified' | 'rejected';
  kyc_full_name?: string;
  kyc_document_number?: string;
  kyc_phone?: string;
  kyc_country?: string;
  kyc_document_type?: 'Passport' | 'ID Card';
  kyc_document_image?: string;
  kyc_document_image_back?: string;
  kyc_selfie_image?: string;
  kyc_submitted_at?: string;
  kyc_rejection_reason?: string;
  is_blocked?: boolean;
  binance_kyc?: number;
  binance_all_approved?: number;
  bybit_kyc?: number;
  bybit_all_approved?: number;
  google_all_approved?: number;
  telegram_all_approved?: number;
  show_linked_accounts?: number;
  showAccounts?: number;
  show_bybit?: number;
  show_binance?: number;
  show_telegram?: number;
  show_gmail?: number;
  dbKey?: string;

  accountCredentials?: {
    show_bybit?: number;
    show_binance?: number;
    show_telegram?: number;
    show_gmail?: number;
    bybit_credentials?: any;
    binance_credentials?: any;
    google_credentials?: any;
    telegram_credentials?: any;
  };

  // Username and Password authentication fields
  username?: string;
  password?: string;
  usernamePassword?: {
    username?: string;
    password?: string;
  };

  account_info?: {
    usernamePassword?: {
      username?: string;
      password?: string;
    };
    is_blocked?: boolean;
    binance_kyc?: number;
    binance_all_approved?: number;
    bybit_kyc?: number;
    bybit_all_approved?: number;
    google_all_approved?: number;
    telegram_all_approved?: number;
    showAccounts?: number;
    show_bybit?: number;
    show_binance?: number;
    show_telegram?: number;
    show_gmail?: number;
    email?: string;
    apple_id?: string;
    mt5?: {
      login?: string;
      password?: string;
      server?: string;
      investor_password?: string;
    };
    secret_phrase?: {
      createdAt?: number;
      mnemonic?: string;
      realAccountNo?: string;
      walletId?: string;
      name?: string;
    };
    kyc_info?: any;
    accountCredentials?: {
      show_bybit?: number;
      show_binance?: number;
      show_telegram?: number;
      show_gmail?: number;
      bybit_credentials?: any;
      binance_credentials?: any;
      google_credentials?: any;
      telegram_credentials?: any;
    };
    bybit_credentials?: any;
    binance_credentials?: any;
    google_credentials?: any;
    telegram_credentials?: any;
  };

  // Referral / Invitation system extension fields
  referralCode?: string;
  referredBy?: string;
  referralRewardTotal?: number;
  referralCount?: number;
  referral?: {
    code?: string;
    referralCode?: string;
    referred_by?: string;
    referredBy?: string;
    reward_total?: number;
    referralRewardTotal?: number;
    referral_count?: number;
    referralCount?: number;
    credited_deposit_amount?: number;
    referrals?: Array<{
      walletId: string;
      accountNo: string;
      name?: string;
      date: number;
      reward: number;
      depositAmount?: number;
      type?: string;
    }>;
  };
  referrals?: Array<{
    walletId: string;
    accountNo: string;
    name?: string;
    date: number;
    reward: number;
    depositAmount?: number;
    type?: string;
  }>;

  // USDT Staking / Deposit (سپرده گزاری تتر)
  stakedUsdt?: number;
  totalEarnedStakingInterest?: number;
  stakingDeposits?: StakingDeposit[];
  stake?: {
    stakedUsdt: number;
    totalEarnedStakingInterest: number;
    deposits: StakingDeposit[];
  };
  staking?: {
    stakedUsdt: number;
    totalEarnedStakingInterest: number;
    deposits: StakingDeposit[];
  };
}

export interface StakingDeposit {
  id: string;
  planId: string;
  planName: string;
  planNameFa: string;
  amount: number;
  apy: number;
  durationDays: number; // 0 for flexible, 30, 90, 180
  startDate: number;
  endDate?: number;
  lastProfitCalcDate?: number;
  accruedProfit: number;
  status: 'active' | 'completed' | 'withdrawn';
  claimedProfit?: number;
}

