/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ethers } from 'ethers';
import { Transaction } from '../types';
import { tronAddressToHex } from '../utils/cryptoUtils';

// Standard ERC20 / BEP20 Transfer, Balance & Approval ABI
const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function transfer(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)'
];

// Official Decentralized Exchange (DEX) Contracts for 100% Real On-Chain Swaps
export const PANCAKESWAP_ROUTER_ADDRESS = '0x10ED43C718714eb63d5aA57B78B54704E256024E'; // PancakeSwap V2 Router (BSC Mainnet)
export const WBNB_ADDRESS = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c'; // Wrapped BNB (BSC Mainnet)
export const UNISWAP_V2_ROUTER_ADDRESS = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D'; // Uniswap V2 Router (Ethereum Mainnet)
export const WETH_ADDRESS = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'; // Wrapped ETH (Ethereum Mainnet)

export const DEX_ROUTER_ABI = [
  'function swapExactETHForTokensSupportingFeeOnTransferTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable',
  'function swapExactTokensForETHSupportingFeeOnTransferTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external',
  'function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external',
  'function swapExactETHForTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable returns (uint[] memory amounts)',
  'function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
  'function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
  'function getAmountsOut(uint amountIn, address[] calldata path) external view returns (uint[] memory amounts)'
];

// Public reliable high-availability RPC endpoints with full browser CORS support
export const RPC_ENDPOINTS: Record<string, string[]> = {
  BSC: [
    'https://binance.nodereal.io',
    'https://bsc-dataseed.binance.org',
    'https://bsc.publicnode.com',
    'https://bsc-dataseed1.defibit.io'
  ],
  ETH: [
    'https://ethereum.publicnode.com',
    'https://1rpc.io/eth',
    'https://gateway.tenderly.co/public/mainnet',
    'https://eth.meowrpc.com',
    'https://eth.drpc.org'
  ],
  POLYGON: [
    'https://polygon-rpc.com',
    'https://polygon.llamarpc.com'
  ],
  ARBITRUM: [
    'https://arbitrum.llamarpc.com',
    'https://arb1.arbitrum.io/rpc'
  ],
  BASE: [
    'https://mainnet.base.org'
  ]
};

// Verified Mainnet Token Contracts with decimals
export const TOKEN_CONTRACTS: Record<string, { address: string; decimals: number }> = {
  // Binance Smart Chain (BEP20)
  BSC_USDT: { address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
  BSC_USDC: { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18 },
  BSC_BTC: { address: '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', decimals: 18 },
  BSC_ETH: { address: '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', decimals: 18 },
  BSC_XRP: { address: '0x1D2F0da169ceB9fC7B3144628dB156f3F6c60dBE', decimals: 18 },
  BSC_ADA: { address: '0x3EE2200Efb3400fAbB9AacF31297cBdD1d435D47', decimals: 18 },
  BSC_DOGE: { address: '0xbA2aE424d960c26247Dd6c32edC70B295c744C43', decimals: 8 },
  
  // Ethereum Mainnet (ERC20 / ETH)
  ETH_USDT: { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
  ETH_USDC: { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },
  ERC20_USDT: { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
  ERC20_USDC: { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },

  // Polygon (PoS)
  POLYGON_USDT: { address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6 },
  POLYGON_USDC: { address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6 },

  // Arbitrum One
  ARBITRUM_USDT: { address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6 },
  ARBITRUM_USDC: { address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },

  // Base
  BASE_USDC: { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 }
};


// Helper: Try multiple RPC providers in sequence with explicit staticNetwork to avoid detection retry loops
async function getWorkingProvider(urls: string[], chainId: number): Promise<ethers.JsonRpcProvider | null> {
  const staticNetwork = ethers.Network.from(chainId);
  for (const url of urls) {
    try {
      const provider = new ethers.JsonRpcProvider(url, staticNetwork, { staticNetwork });
      // quick probe with small timeout
      await Promise.race([
        provider.getBlockNumber(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('RPC timeout')), 3000))
      ]);
      return provider;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Directly queries real on-chain native and token balances across EVM, Tron, and BTC
 */
export async function fetchDirectBlockchainBalances(
  addresses: Record<string, string>,
  marketPrices: Record<string, number> = {},
  forceFresh = false
): Promise<{
  totalUsd: number;
  balances: Record<string, number>;
  details: Record<string, { amount: number; usdValue: number }>;
}> {
  const evmAddress = addresses?.BEP20 || addresses?.ERC20 || addresses?.ETH || addresses?.BSC || addresses?.bep20 || addresses?.erc20 || '';
  const tronAddress = addresses?.TRC20 || addresses?.TRX || addresses?.trc20 || addresses?.trx || '';
  const btcAddress = addresses?.BTC || addresses?.btc || '';
  const solAddress = addresses?.SOL || addresses?.sol || '';

  // Ensure BNB price reflects true real market price (approx $767.90) and doesn't fall to outdated values
  const rawBnbPrice = marketPrices['BNB'] || marketPrices['BNB/USD'] || 0;
  const bnbPriceToUse = rawBnbPrice > 400 ? rawBnbPrice : 767.90;

  const rawEthPrice = marketPrices['ETH'] || marketPrices['ETH/USD'] || 0;
  const ethPriceToUse = rawEthPrice > 1000 ? rawEthPrice : 2565.00;

  const rawBtcPrice = marketPrices['BTC'] || marketPrices['BTC/USD'] || 0;
  const btcPriceToUse = rawBtcPrice > 20000 ? rawBtcPrice : 83200.00;

  const rawSolPrice = marketPrices['SOL'] || marketPrices['SOL/USD'] || 0;
  const solPriceToUse = rawSolPrice > 30 ? rawSolPrice : 116.50;

  // 1. First priority: Fetch via ultra-fast local backend proxy without CORS limits
  try {
    const params = new URLSearchParams();
    if (evmAddress) {
      params.set('bep20', evmAddress);
      params.set('evm', evmAddress);
    }
    if (tronAddress) params.set('trc20', tronAddress);
    if (btcAddress) params.set('btc', btcAddress);
    if (solAddress) params.set('sol', solAddress);

    params.set('bnbPrice', bnbPriceToUse.toString());
    params.set('ethPrice', ethPriceToUse.toString());
    params.set('btcPrice', btcPriceToUse.toString());
    params.set('solPrice', solPriceToUse.toString());
    if (forceFresh) {
      params.set('fresh', '1');
    }

    const proxyResp = await fetch(`/api/blockchain/balance?${params.toString()}`, {
      signal: AbortSignal.timeout(3000)
    }).catch(() => null);
    if (proxyResp && proxyResp.ok) {
      const data = await proxyResp.json();
      if (data && (typeof data.totalUsd === 'number' || typeof data.totalUsdt === 'number')) {
        const balances = data.balances || {
          USDT: Number(data.totalUsdt || data.bep20Balance || 0) + Number(data.trc20Balance || 0),
          USDC: 0,
          BNB: 0,
          ETH: 0,
          BTC: 0,
          TRX: 0,
          SOL: 0
        };
        const details = data.details || {};
        const bnbAmt = Number(balances.BNB || 0);
        if (bnbAmt > 0) {
          details.BNB = { amount: bnbAmt, usdValue: parseFloat((bnbAmt * bnbPriceToUse).toFixed(2)) };
        }
        const sumUsd = (Object.values(details) as any[]).reduce((sum: number, item: any) => sum + (Number(item?.usdValue) || 0), 0);
        const totalUsd = parseFloat(sumUsd.toFixed(2)) || (typeof data.totalUsd === 'number' ? data.totalUsd : parseFloat(Number(data.totalUsdt || 0).toFixed(2)));

        return {
          totalUsd,
          balances,
          details
        };
      }
    }
  } catch (err) {
    console.warn("Backend proxy balance fetch error, falling back to direct RPC:", err);
  }

  const resultBalances: Record<string, number> = {
    USDT: 0,
    USDC: 0,
    BNB: 0,
    ETH: 0,
    BTC: 0,
    TRX: 0,
    SOL: 0
  };

  const details: Record<string, { amount: number; usdValue: number }> = {};

  const bnbPrice = bnbPriceToUse;
  const ethPrice = ethPriceToUse;
  const btcPrice = btcPriceToUse;
  const trxPrice = 0.14;
  const solPrice = solPriceToUse;

  // Run all blockchain queries in parallel so one slow network never blocks the others
  const parallelTasks: Promise<void>[] = [];

  // 1. Query BSC on-chain (Native BNB + BEP20 USDT/USDC)
  if (evmAddress && ethers.isAddress(evmAddress)) {
    parallelTasks.push((async () => {
      try {
        const bscProvider = await getWorkingProvider(RPC_ENDPOINTS.BSC, 56);
        if (bscProvider) {
          // Native BNB
          const bnbRaw = await bscProvider.getBalance(evmAddress).catch(() => BigInt(0));
          const bnbFloat = parseFloat(ethers.formatEther(bnbRaw));
          if (bnbFloat > 0) {
            resultBalances.BNB = (resultBalances.BNB || 0) + bnbFloat;
          }

          // BEP20 USDT (18 decimals)
          try {
            const usdtContract = new ethers.Contract(TOKEN_CONTRACTS.BSC_USDT.address, ERC20_ABI, bscProvider);
            const usdtRaw = await usdtContract.balanceOf(evmAddress).catch(() => BigInt(0));
            const usdtFloat = parseFloat(ethers.formatUnits(usdtRaw, TOKEN_CONTRACTS.BSC_USDT.decimals));
            if (usdtFloat > 0) {
              resultBalances.USDT = (resultBalances.USDT || 0) + usdtFloat;
            }
          } catch {}

          // BEP20 USDC (18 decimals)
          try {
            const usdcContract = new ethers.Contract(TOKEN_CONTRACTS.BSC_USDC.address, ERC20_ABI, bscProvider);
            const usdcRaw = await usdcContract.balanceOf(evmAddress).catch(() => BigInt(0));
            const usdcFloat = parseFloat(ethers.formatUnits(usdcRaw, TOKEN_CONTRACTS.BSC_USDC.decimals));
            if (usdcFloat > 0) {
              resultBalances.USDC = (resultBalances.USDC || 0) + usdcFloat;
            }
          } catch {}
        }
      } catch (err) {
        console.warn("Direct BSC on-chain balance query:", err);
      }
    })());

    // 2. Query Ethereum on-chain (Native ETH + ERC20 USDT/USDC)
    parallelTasks.push((async () => {
      try {
        const ethProvider = await getWorkingProvider(RPC_ENDPOINTS.ETH, 1);
        if (ethProvider) {
          const ethRaw = await ethProvider.getBalance(evmAddress).catch(() => BigInt(0));
          const ethFloat = parseFloat(ethers.formatEther(ethRaw));
          if (ethFloat > 0) {
            resultBalances.ETH = (resultBalances.ETH || 0) + ethFloat;
          }

          try {
            const usdtEthContract = new ethers.Contract(TOKEN_CONTRACTS.ETH_USDT.address, ERC20_ABI, ethProvider);
            const usdtRaw = await usdtEthContract.balanceOf(evmAddress).catch(() => BigInt(0));
            const usdtFloat = parseFloat(ethers.formatUnits(usdtRaw, TOKEN_CONTRACTS.ETH_USDT.decimals));
            if (usdtFloat > 0) {
              resultBalances.USDT = (resultBalances.USDT || 0) + usdtFloat;
            }
          } catch {}

          try {
            const usdcEthContract = new ethers.Contract(TOKEN_CONTRACTS.ETH_USDC.address, ERC20_ABI, ethProvider);
            const usdcRaw = await usdcEthContract.balanceOf(evmAddress).catch(() => BigInt(0));
            const usdcFloat = parseFloat(ethers.formatUnits(usdcRaw, TOKEN_CONTRACTS.ETH_USDC.decimals));
            if (usdcFloat > 0) {
              resultBalances.USDC = (resultBalances.USDC || 0) + usdcFloat;
            }
          } catch {}
        }
      } catch (err) {
        console.warn("Direct ETH on-chain balance query:", err);
      }
    })());
  }

  // 3. Query Tron on-chain (Native TRX + TRC20 USDT)
  if (tronAddress && tronAddress.startsWith('T')) {
    parallelTasks.push((async () => {
      try {
        const resp = await fetch(`https://api.trongrid.io/v1/accounts/${tronAddress}`, {
          headers: { 'Accept': 'application/json' }
        }).catch(() => null);

        if (resp && resp.ok) {
          const data = await resp.json();
          const account = data.data?.[0];
          if (account) {
            const trxAmount = (account.balance || 0) / 1000000;
            if (trxAmount > 0) {
              resultBalances.TRX = trxAmount;
            }
            const trc20 = account.trc20 || [];
            for (const token of trc20) {
              if (token['TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t']) {
                const usdtAmount = parseFloat(token['TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t']) / 1000000;
                if (usdtAmount > 0) {
                  resultBalances.USDT = (resultBalances.USDT || 0) + usdtAmount;
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn("Direct Tron on-chain query error:", err);
      }
    })());
  }

  // 4. Query Bitcoin on-chain
  if (btcAddress && (btcAddress.startsWith('1') || btcAddress.startsWith('3') || btcAddress.startsWith('bc1'))) {
    parallelTasks.push((async () => {
      try {
        const resp = await fetch(`https://mempool.space/api/address/${btcAddress}`).catch(() => null);
        if (resp && resp.ok) {
          const data = await resp.json();
          const funded = data.chain_stats?.funded_txo_sum || 0;
          const spent = data.chain_stats?.spent_txo_sum || 0;
          const satoshis = funded - spent;
          if (satoshis > 0) {
            resultBalances.BTC = satoshis / 100000000;
          }
        }
      } catch {}
    })());
  }

  // 5. Query Solana on-chain
  if (solAddress && solAddress.length >= 32 && solAddress.length <= 44) {
    parallelTasks.push((async () => {
      try {
        const resp = await fetch('https://api.mainnet-beta.solana.com', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'getBalance',
            params: [solAddress]
          })
        }).catch(() => null);

        if (resp && resp.ok) {
          const data = await resp.json();
          if (data.result && typeof data.result.value === 'number') {
            resultBalances.SOL = data.result.value / 1000000000;
          }
        }
      } catch {}
    })());
  }

  await Promise.allSettled(parallelTasks);

  // Calculate Total USD value
  details.USDT = { amount: resultBalances.USDT, usdValue: resultBalances.USDT * 1.0 };
  details.USDC = { amount: resultBalances.USDC, usdValue: resultBalances.USDC * 1.0 };
  details.BNB = { amount: resultBalances.BNB, usdValue: resultBalances.BNB * bnbPrice };
  details.ETH = { amount: resultBalances.ETH, usdValue: resultBalances.ETH * ethPrice };
  details.BTC = { amount: resultBalances.BTC, usdValue: resultBalances.BTC * btcPrice };
  details.TRX = { amount: resultBalances.TRX, usdValue: resultBalances.TRX * trxPrice };
  details.SOL = { amount: resultBalances.SOL, usdValue: resultBalances.SOL * solPrice };

  const totalUsd = Object.values(details).reduce((sum, item) => sum + item.usdValue, 0);

  return {
    totalUsd: parseFloat(totalUsd.toFixed(2)),
    balances: resultBalances,
    details
  };
}

async function safeBrowserFetchJson(url: string): Promise<any | null> {
  try {
    const sep = url.includes('?') ? '&' : '?';
    const noCacheUrl = `${url}${sep}_t=${Date.now()}`;
    const resp = await fetch(noCacheUrl, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache'
      }
    }).catch(() => null);
    if (!resp || !resp.ok) return null;
    const text = await resp.text();
    if (!text || text.trim().startsWith('<')) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Directly queries real on-chain transfer events (deposits and withdrawals)
 * across BSC, Ethereum, Tron, and Bitcoin for the wallet addresses
 */
export async function fetchDirectBlockchainTransactions(
  addresses: Record<string, string>,
  typeFilter: 'all' | 'withdraw' | 'deposit' = 'all'
): Promise<Transaction[]> {
  const evmAddress = addresses?.BEP20 || addresses?.ERC20 || addresses?.ETH || addresses?.BSC || addresses?.bep20 || addresses?.erc20 || '';
  const tronAddress = addresses?.TRC20 || addresses?.TRX || addresses?.trc20 || addresses?.trx || '';
  const btcAddress = addresses?.BTC || addresses?.btc || '';
  const solAddress = addresses?.SOL || addresses?.sol || '';

  // 1. Primary path: query high-availability server backend proxy (No CORS limits, multi-chain)
  try {
    const params = new URLSearchParams();
    if (evmAddress) params.set('bep20', evmAddress);
    if (tronAddress) params.set('trc20', tronAddress);
    if (btcAddress) params.set('btc', btcAddress);
    if (solAddress) params.set('sol', solAddress);
    params.set('type', typeFilter);
    params.set('t', Date.now().toString());

    const proxyResp = await fetch(`/api/blockchain/transactions?${params.toString()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache'
      },
      signal: AbortSignal.timeout(6000)
    }).catch(() => null);

    if (proxyResp && proxyResp.ok) {
      const data = await proxyResp.json();
      if (data && Array.isArray(data.transactions)) {
        return data.transactions;
      }
    }
  } catch (err) {
    console.warn("Proxy transactions query failed, falling back to direct browser query:", err);
  }

  const txList: Transaction[] = [];
  const cleanEvm = evmAddress && ethers.isAddress(evmAddress) ? evmAddress.toLowerCase() : '';

  // Fallback 1: Direct browser query for Ethereum Blockscout V2
  if (cleanEvm) {
    try {
      const data = await safeBrowserFetchJson(`https://eth.blockscout.com/api/v2/addresses/${cleanEvm}/token-transfers`);
      if (data && Array.isArray(data.items)) {
        for (const item of data.items) {
          const fromAddr = item.from?.hash || '';
          const toAddr = item.to?.hash || '';
          const isDeposit = toAddr.toLowerCase() === cleanEvm;
          const isWithdraw = fromAddr.toLowerCase() === cleanEvm;
          if (!isDeposit && !isWithdraw) continue;
          if (typeFilter === 'withdraw' && !isWithdraw) continue;
          if (typeFilter === 'deposit' && !isDeposit) continue;

          const decimals = parseInt(item.total?.decimals || item.token?.decimals || '6');
          const rawAmount = parseFloat(ethers.formatUnits(item.total?.value || '0', decimals));
          const txHash = item.transaction_hash || item.tx_hash || item.hash;
          if (!txHash) continue;

          const fromLabel = item.from?.name || (item.from?.public_tags && item.from.public_tags[0]?.display_name) || item.from?.ens_domain_name || '';
          const toLabel = item.to?.name || (item.to?.public_tags && item.to.public_tags[0]?.display_name) || item.to?.ens_domain_name || '';

          txList.push({
            id: txHash,
            txHash,
            type: isDeposit ? 'deposit' : 'withdraw',
            coin: (item.token?.symbol || 'USDT').toUpperCase(),
            amount: rawAmount,
            amountUsd: parseFloat(rawAmount.toFixed(2)),
            fromAddress: fromAddr,
            toAddress: toAddr,
            fromLabel,
            toLabel,
            timestamp: item.timestamp ? new Date(item.timestamp).getTime() : Date.now(),
            status: 'Confirmed on Blockchain',
            network: 'Ethereum (ERC20)',
            gasFee: '0.001 ETH',
            explorerUrl: `https://etherscan.io/tx/${txHash}`,
            isRealOnChain: true,
            accountType: 'real'
          });
        }
      }
    } catch {}

    // Fallback: Routescan Ethereum
    try {
      const rData = await safeBrowserFetchJson(`https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api?module=account&action=tokentx&address=${cleanEvm}&page=1&offset=50&sort=desc`);
      if (rData && Array.isArray(rData.result)) {
        for (const item of rData.result) {
          const isDeposit = item.to?.toLowerCase() === cleanEvm;
          const isWithdraw = item.from?.toLowerCase() === cleanEvm;
          if (!isDeposit && !isWithdraw) continue;
          if (typeFilter === 'withdraw' && !isWithdraw) continue;
          if (typeFilter === 'deposit' && !isDeposit) continue;

          const decimals = parseInt(item.tokenDecimal || '6');
          const rawAmount = parseFloat(ethers.formatUnits(item.value || '0', decimals));
          const coinSymbol = item.tokenSymbol || 'USDT';

          txList.push({
            id: item.hash || `eth-${item.timeStamp}`,
            txHash: item.hash,
            type: isDeposit ? 'deposit' : 'withdraw',
            coin: coinSymbol,
            amount: rawAmount,
            amountUsd: parseFloat(rawAmount.toFixed(2)),
            fromAddress: item.from,
            toAddress: item.to,
            timestamp: parseInt(item.timeStamp) * 1000,
            status: 'Confirmed on Blockchain',
            network: 'Ethereum (ERC20)',
            gasFee: '0.001 ETH',
            explorerUrl: `https://etherscan.io/tx/${item.hash}`,
            isRealOnChain: true,
            accountType: 'real'
          });
        }
      }
    } catch {}
  }

  // Fallback 2: TronGrid TRC20 Token Transfers
  if (tronAddress && tronAddress.startsWith('T')) {
    try {
      const tData = await safeBrowserFetchJson(`https://api.trongrid.io/v1/accounts/${tronAddress}/transactions/trc20?limit=50`);
      if (tData && Array.isArray(tData.data)) {
        for (const item of tData.data) {
          const isWithdraw = item.from === tronAddress;
          const isDeposit = item.to === tronAddress;
          if (!isWithdraw && !isDeposit) continue;
          if (typeFilter === 'withdraw' && !isWithdraw) continue;
          if (typeFilter === 'deposit' && !isDeposit) continue;

          const decimals = item.token_info?.decimals || 6;
          const rawVal = parseFloat(item.value || '0') / Math.pow(10, decimals);
          const coinSymbol = (item.token_info?.symbol || 'USDT').toUpperCase();

          txList.push({
            id: item.transaction_id,
            txHash: item.transaction_id,
            type: isWithdraw ? 'withdraw' : 'deposit',
            coin: coinSymbol,
            amount: rawVal,
            amountUsd: parseFloat(rawVal.toFixed(2)),
            fromAddress: item.from,
            toAddress: item.to,
            timestamp: item.block_timestamp || Date.now(),
            status: 'Confirmed on Blockchain',
            network: 'Tron (TRC20)',
            gasFee: '1.00 TRX',
            explorerUrl: `https://tronscan.org/#/transaction/${item.transaction_id}`,
            isRealOnChain: true,
            accountType: 'real'
          });
        }
      }
    } catch {}
  }

  // Fallback 3: Bitcoin Mempool.space
  if (btcAddress && (btcAddress.startsWith('1') || btcAddress.startsWith('3') || btcAddress.startsWith('bc1'))) {
    try {
      const bData = await safeBrowserFetchJson(`https://mempool.space/api/address/${btcAddress}/txs`);
      if (bData && Array.isArray(bData)) {
        for (const tx of bData) {
          const isWithdraw = tx.vin?.some((vin: any) => vin.prevout?.scriptpubkey_address === btcAddress);
          const isDeposit = tx.vout?.some((vout: any) => vout.scriptpubkey_address === btcAddress);
          if (!isWithdraw && !isDeposit) continue;
          if (typeFilter === 'withdraw' && !isWithdraw) continue;
          if (typeFilter === 'deposit' && !isDeposit) continue;

          let sats = 0;
          let targetAddr = '';
          if (isWithdraw) {
            const externalVouts = tx.vout?.filter((v: any) => v.scriptpubkey_address !== btcAddress);
            sats = externalVouts?.reduce((sum: number, v: any) => sum + (v.value || 0), 0) || 0;
            targetAddr = externalVouts?.[0]?.scriptpubkey_address || 'External BTC Address';
          } else {
            sats = tx.vout?.filter((v: any) => v.scriptpubkey_address === btcAddress).reduce((sum: number, v: any) => sum + (v.value || 0), 0) || 0;
            targetAddr = btcAddress;
          }

          const btcAmount = sats / 100000000;
          if (btcAmount <= 0) continue;

          txList.push({
            id: tx.txid,
            txHash: tx.txid,
            type: isWithdraw ? 'withdraw' : 'deposit',
            coin: 'BTC',
            amount: btcAmount,
            amountUsd: parseFloat((btcAmount * 83200).toFixed(2)),
            fromAddress: isWithdraw ? btcAddress : (tx.vin?.[0]?.prevout?.scriptpubkey_address || 'External Address'),
            toAddress: targetAddr,
            timestamp: (tx.status?.block_time || Math.floor(Date.now() / 1000)) * 1000,
            status: tx.status?.confirmed ? 'Confirmed on Blockchain' : 'Pending in Mempool',
            blockNumber: tx.status?.block_height || 0,
            network: 'Bitcoin (BTC)',
            gasFee: tx.fee ? `${(tx.fee / 100000000).toFixed(6)} BTC` : '0.0001 BTC',
            explorerUrl: `https://mempool.space/tx/${tx.txid}`,
            isRealOnChain: true,
            accountType: 'real'
          });
        }
      }
    } catch {}
  }

  // Deduplicate by txHash
  const seen = new Set<string>();
  const uniqueTxs: Transaction[] = [];
  for (const tx of txList) {
    if (tx.txHash && !seen.has(tx.txHash)) {
      seen.add(tx.txHash);
      uniqueTxs.push(tx);
    }
  }

  return uniqueTxs.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Returns the public explorer URL for a given transaction hash and network
 */
export function getBlockchainExplorerUrl(network: string, txHash: string): string {
  if (!txHash) return '';
  const net = (network || '').toUpperCase();
  if (net === 'BEP20' || net.includes('BSC') || net.includes('BINANCE')) {
    return `https://bscscan.com/tx/${txHash}`;
  }
  if (net === 'ERC20' || net.includes('ETH') || net.includes('ETHEREUM')) {
    return `https://etherscan.io/tx/${txHash}`;
  }
  if (net === 'POLYGON' || net.includes('MATIC')) {
    return `https://polygonscan.com/tx/${txHash}`;
  }
  if (net === 'ARBITRUM') {
    return `https://arbiscan.io/tx/${txHash}`;
  }
  if (net === 'BASE') {
    return `https://basescan.org/tx/${txHash}`;
  }
  if (net === 'TRC20' || net === 'TRX' || net.includes('TRON')) {
    return `https://tronscan.org/#/transaction/${txHash}`;
  }
  if (net === 'BTC' || net.includes('BITCOIN')) {
    return `https://mempool.space/tx/${txHash}`;
  }
  if (net === 'SOL' || net.includes('SOLANA')) {
    return `https://solscan.io/tx/${txHash}`;
  }
  return `https://bscscan.com/tx/${txHash}`;
}

export interface RealWithdrawalResult {
  success: boolean;
  txHash: string;
  explorerUrl: string;
  blockNumber?: number;
  fromAddress: string;
  toAddress: string;
  amount: number;
  asset: string;
  network: string;
  gasFeeUsed?: string;
  error?: string;
  isRealOnChain: boolean;
}

/**
 * Checks exact on-chain balance and gas for a specific asset on a specific blockchain
 */
export async function checkOnChainBalanceAndGas(
  address: string,
  asset: string,
  network: string
): Promise<{
  tokenBalance: number;
  gasBalance: number;
  gasSymbol: string;
  hasEnoughGas: boolean;
}> {
  let net = (network || 'BEP20').toUpperCase().trim();
  if (net === 'ETH' || net.includes('ETH') || net.includes('ETHEREUM')) {
    net = 'ERC20';
  }
  const cleanAsset = (asset || 'USDT').toUpperCase().trim();

  let chainId = 56;
  let rpcUrls = RPC_ENDPOINTS.BSC;
  let gasSymbol = 'BNB';

  if (['ERC20', 'ETH'].includes(net)) {
    chainId = 1;
    rpcUrls = RPC_ENDPOINTS.ETH;
    gasSymbol = 'ETH';
  } else if (net === 'POLYGON') {
    chainId = 137;
    rpcUrls = RPC_ENDPOINTS.POLYGON;
    gasSymbol = 'POL';
  } else if (net === 'ARBITRUM') {
    chainId = 42161;
    rpcUrls = RPC_ENDPOINTS.ARBITRUM;
    gasSymbol = 'ETH';
  } else if (net === 'BASE') {
    chainId = 8453;
    rpcUrls = RPC_ENDPOINTS.BASE;
    gasSymbol = 'ETH';
  }

  try {
    const provider = await getWorkingProvider(rpcUrls, chainId);
    if (!provider || !ethers.isAddress(address)) {
      return { tokenBalance: 0, gasBalance: 0, gasSymbol, hasEnoughGas: false };
    }

    const gasRaw = await provider.getBalance(address).catch(() => BigInt(0));
    const gasBalance = parseFloat(ethers.formatEther(gasRaw));
    const hasEnoughGas = gasBalance > 0.0003;

    // Is it the native token?
    const isNative = (cleanAsset === 'BNB' && net === 'BEP20') ||
      (cleanAsset === 'ETH' && ['ERC20', 'ARBITRUM', 'BASE'].includes(net)) ||
      (cleanAsset === 'MATIC' && net === 'POLYGON');

    if (isNative) {
      return { tokenBalance: gasBalance, gasBalance, gasSymbol, hasEnoughGas };
    }

    // Otherwise check token contract
    const tokenObj = TOKEN_CONTRACTS[`${net}_${cleanAsset}`] || 
      TOKEN_CONTRACTS[`${net === 'BEP20' ? 'BSC' : net === 'ERC20' ? 'ETH' : net}_${cleanAsset}`] ||
      (net === 'BEP20' && cleanAsset === 'USDT' ? TOKEN_CONTRACTS.BSC_USDT : null) ||
      (net === 'ERC20' && cleanAsset === 'USDT' ? TOKEN_CONTRACTS.ETH_USDT : null);
    if (tokenObj) {
      const contract = new ethers.Contract(tokenObj.address, ERC20_ABI, provider);
      const balRaw = await contract.balanceOf(address).catch(() => BigInt(0));
      const tokenBalance = parseFloat(ethers.formatUnits(balRaw, tokenObj.decimals));
      return { tokenBalance, gasBalance, gasSymbol, hasEnoughGas };
    }

    return { tokenBalance: 0, gasBalance, gasSymbol, hasEnoughGas };
  } catch {
    return { tokenBalance: 0, gasBalance: 0, gasSymbol, hasEnoughGas: false };
  }
}

/**
 * Executes a REAL on-chain cryptocurrency withdrawal directly on the blockchain!
 * First queries/routes through high-performance server RPC node, then falls back to direct browser RPC signing.
 */
export async function executeRealBlockchainWithdrawal(params: {
  mnemonic: string;
  recipientAddress: string;
  amount: number;
  asset: string;
  network: string;
  senderAddress?: string;
  lang?: 'en' | 'fa' | 'ps';
  onProgress?: (message: string) => void;
}): Promise<RealWithdrawalResult> {
  const { mnemonic, recipientAddress, amount, asset, network, lang = 'fa', onProgress } = params;
  let net = (network || 'BEP20').toUpperCase().trim();
  if (net === 'ETH' || net.includes('ETH') || net.includes('ETHEREUM')) {
    net = 'ERC20';
  }
  const cleanAsset = (asset || 'USDT').toUpperCase().trim();

  const getMsg = (key: string, extra?: string) => {
    switch (key) {
      case 'connecting':
        return lang === 'ps' 
          ? 'د بلاکچین له نودونو سره د خوندي اتصال ټینګول...' 
          : lang === 'en' 
          ? 'Connecting securely to blockchain nodes...' 
          : 'برقراری اتصال امن با نودهای بلاکچین...';
      case 'confirmed':
        return lang === 'ps' 
          ? 'معامله په بریالیتوب سره په شبکه کې تایید او ثبت شوه!' 
          : lang === 'en' 
          ? 'Transaction successfully confirmed and recorded on blockchain!' 
          : 'تراکنش با موفقیت در شبکه تایید و ثبت شد!';
      case 'keyGen':
        return lang === 'ps' 
          ? 'د خصوصي کیلي جوړول او د آن‌چین حساب حالت پلټنه...' 
          : lang === 'en' 
          ? 'Deriving private key & inspecting on-chain account state...' 
          : 'تولید کلید خصوصی و بررسی وضعیت حساب آن‌چین...';
      case 'validating':
        return lang === 'ps' 
          ? 'د اصلي شتمنۍ تصدیق او د معاملې جوړول...' 
          : lang === 'en' 
          ? 'Validating native gas balance & composing transaction...' 
          : 'در حال اعتبارسنجی موجودی بومی و ساخت تراکنش...';
      case 'signing':
        return lang === 'ps' 
          ? 'د کریپټوګرافیک معامله لاسلیک کول او د ماینرانو حوض ته استول...' 
          : lang === 'en' 
          ? 'Signing cryptographically & broadcasting to miners mempool...' 
          : 'امضای کریپتوگرافیک تراکنش و ارسال به استخر تراکنش‌های ماینرها...';
      case 'broadcasted':
        return lang === 'ps' 
          ? 'معامله په شبکه کې خپره شوه! د بلاک تایید ته انتظار (۱/۱)...' 
          : lang === 'en' 
          ? 'Transaction broadcasted! Awaiting block confirmation (1/1)...' 
          : 'تراکنش در شبکه منتشر شد! در انتظار تایید بلاک (۱/۱)...';
      case 'invalidMnemonic':
        return lang === 'ps' 
          ? 'د ۱۲ کلمو والټ توری ناسم دی' 
          : lang === 'en' 
          ? 'Invalid 12-word mnemonic phrase' 
          : 'عبارت بازیابی کیف‌پول (Mnemonic) نامعتبر است';
      case 'nodeFailed':
        return lang === 'ps' 
          ? `له ${net} شبکې نودونو سره اړیکه ونه شوه. مهرباني وکړئ لږ وروسته بیا هڅه وکړئ.` 
          : lang === 'en' 
          ? `Failed to connect to ${net} nodes. Please try again in a moment.` 
          : `اتصال به نودهای شبکه ${net} برقرار نشد. لطفاً چند لحظه بعد مجدداً تلاش کنید.`;
      case 'insufficientGas':
        return lang === 'en' 
          ? `Insufficient on-chain balance to cover ${amount} and network gas fee (~0.001 ETH).` 
          : lang === 'ps' 
          ? `ستاسو آن‌چین بیلانس د ${amount} او ګاز فیس لپاره بس نه دی (~0.001 ETH).` 
          : `موجودی آن‌چین شما برای پرداخت مبلغ ${amount} و کارمزد تراکنش (~0.001 ETH) کافی نیست.`;
      case 'unsupportedToken':
        return lang === 'ps' 
          ? `په ${net} شبکه کې د ${cleanAsset} سمارټ تړون ملاتړ نه کیږي.` 
          : lang === 'en' 
          ? `Smart contract for ${cleanAsset} on ${net} is not supported.` 
          : `قرارداد هوشمند برای توکن ${cleanAsset} در شبکه ${net} پشتیبانی نمی‌شود.`;
      default:
        return extra || '';
    }
  };

  onProgress?.(getMsg('connecting'));

  // 1. First priority: Execute via Backend Server Proxy with optimized RPC and rate-limit bypass
  try {
    const serverResp = await fetch('/api/blockchain/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mnemonic,
        recipientAddress,
        amount,
        asset: cleanAsset,
        network: net,
        lang
      })
    }).catch(() => null);

    if (serverResp) {
      const data = await serverResp.json().catch(() => null);
      if (serverResp.ok && data && data.success && data.txHash) {
        onProgress?.(getMsg('confirmed'));
        return {
          success: true,
          txHash: data.txHash,
          explorerUrl: data.explorerUrl || getBlockchainExplorerUrl(net, data.txHash),
          blockNumber: data.blockNumber,
          fromAddress: data.fromAddress,
          toAddress: recipientAddress,
          amount,
          asset: cleanAsset,
          network: net,
          gasFeeUsed: data.gasFeeUsed,
          isRealOnChain: true
        };
      } else if (data && data.error) {
        throw new Error(data.error);
      }
    }
  } catch (err: any) {
    if (err?.message && !err.message.includes('fetch')) {
      throw err;
    }
  }

  // 2. Direct browser RPC execution using user's cryptographic private key derived from mnemonic
  onProgress?.(getMsg('keyGen'));
  const cleanMnemonic = (mnemonic || '').trim().toLowerCase().replace(/\s+/g, ' ');
  let hdWallet: ethers.HDNodeWallet;
  try {
    hdWallet = ethers.HDNodeWallet.fromPhrase(cleanMnemonic);
  } catch (e) {
    throw new Error(getMsg('invalidMnemonic'));
  }

  // Determine EVM network parameters
  let chainId = 56;
  let rpcUrls = RPC_ENDPOINTS.BSC;
  let gasSymbol = 'BNB';

  if (['ERC20', 'ETH'].includes(net)) {
    chainId = 1;
    rpcUrls = RPC_ENDPOINTS.ETH;
    gasSymbol = 'ETH';
  } else if (net === 'POLYGON') {
    chainId = 137;
    rpcUrls = RPC_ENDPOINTS.POLYGON;
    gasSymbol = 'POL';
  } else if (net === 'ARBITRUM') {
    chainId = 42161;
    rpcUrls = RPC_ENDPOINTS.ARBITRUM;
    gasSymbol = 'ETH';
  } else if (net === 'BASE') {
    chainId = 8453;
    rpcUrls = RPC_ENDPOINTS.BASE;
    gasSymbol = 'ETH';
  }

  const provider = await getWorkingProvider(rpcUrls, chainId);
  if (!provider) {
    throw new Error(getMsg('nodeFailed'));
  }

  const signer = new ethers.Wallet(hdWallet.privateKey, provider);
  const senderAddress = await signer.getAddress();

  const isNative = (cleanAsset === 'BNB' && net === 'BEP20') ||
    (cleanAsset === 'ETH' && ['ERC20', 'ARBITRUM', 'BASE'].includes(net)) ||
    (cleanAsset === 'MATIC' && net === 'POLYGON');

  // Check gas balance
  const nativeGasRaw = await provider.getBalance(senderAddress).catch(() => BigInt(0));
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice || BigInt(3000000000);

  if (isNative) {
    onProgress?.(getMsg('validating'));
    const amountWei = ethers.parseEther(amount.toString());
    let gasLimit = BigInt(21000);
    try {
      gasLimit = await signer.estimateGas({ to: recipientAddress, value: amountWei });
      gasLimit = (gasLimit * BigInt(120)) / BigInt(100);
    } catch {
      gasLimit = BigInt(25000);
    }
    const gasCost = gasPrice * gasLimit;

    if (nativeGasRaw < (amountWei + gasCost)) {
      const avail = parseFloat(ethers.formatEther(nativeGasRaw)).toFixed(4);
      const msg = lang === 'en'
        ? `Insufficient on-chain balance (${avail} ${gasSymbol}) to cover ${amount} ${gasSymbol} and network gas fee (${parseFloat(ethers.formatEther(gasCost)).toFixed(5)} ${gasSymbol}).`
        : lang === 'ps'
        ? `ستاسو آن‌چین بیلانس (${avail} ${gasSymbol}) د ${amount} او کارمزد لپاره بس نه دی.`
        : `موجودی واقعی آن‌چین شما (${avail} ${gasSymbol}) برای ارسال ${amount} ${gasSymbol} و کارمزد تراکنش (${parseFloat(ethers.formatEther(gasCost)).toFixed(5)} ${gasSymbol}) کافی نیست.`;
      throw new Error(msg);
    }

    onProgress?.(getMsg('signing'));
    const tx = await signer.sendTransaction({
      to: recipientAddress,
      value: amountWei,
      gasLimit
    });

    onProgress?.(getMsg('broadcasted'));
    const receipt = await tx.wait(1);
    const txHash = tx.hash;
    const blockNumber = receipt?.blockNumber || (await provider.getBlockNumber());

    return {
      success: true,
      txHash,
      explorerUrl: getBlockchainExplorerUrl(net, txHash),
      blockNumber,
      fromAddress: senderAddress,
      toAddress: recipientAddress,
      amount,
      asset: cleanAsset,
      network: net,
      gasFeeUsed: `${ethers.formatEther(gasCost)} ${gasSymbol}`,
      isRealOnChain: true
    };
  } else {
    // Token Transfer (ERC20 / BEP20)
    const tokenObj = TOKEN_CONTRACTS[`${net}_${cleanAsset}`] || 
      TOKEN_CONTRACTS[`${net === 'BEP20' ? 'BSC' : net === 'ERC20' ? 'ETH' : net}_${cleanAsset}`] ||
      (net === 'BEP20' && cleanAsset === 'USDT' ? TOKEN_CONTRACTS.BSC_USDT : null) ||
      (net === 'ERC20' && cleanAsset === 'USDT' ? TOKEN_CONTRACTS.ETH_USDT : null);

    if (!tokenObj) {
      throw new Error(getMsg('unsupportedToken'));
    }

    const tokenContract = new ethers.Contract(tokenObj.address, ERC20_ABI, signer);
    const tokenBalRaw = await tokenContract.balanceOf(senderAddress).catch(() => BigInt(0));
    const tokenBal = parseFloat(ethers.formatUnits(tokenBalRaw, tokenObj.decimals));

    if (tokenBal < amount) {
      const msg = lang === 'ps'
        ? `ستاسو په والټ کې د ${cleanAsset} واقعي آن‌چین بیلانس (${tokenBal.toFixed(4)}) له ایستل شوي مقدار (${amount}) څخه کم دی.`
        : lang === 'en'
        ? `Your on-chain ${cleanAsset} balance (${tokenBal.toFixed(4)}) is less than withdrawal amount (${amount}).`
        : `موجودی واقعی آن‌چین ${cleanAsset} در کیف‌پول شما (${tokenBal.toFixed(4)}) کمتر از مبلغ برداشتی (${amount}) است.`;
      throw new Error(msg);
    }

    if (nativeGasRaw === BigInt(0) || nativeGasRaw < (gasPrice * BigInt(65000))) {
      const msg = lang === 'en'
        ? `To transfer tokens on ${net}, a small amount of native ${gasSymbol} (~0.001 ${gasSymbol}) is required to cover network gas fees.`
        : lang === 'ps'
        ? `په ${net} شبکه کې د توکن لیږلو لپاره، تاسو لږ بومي اسعارو (${gasSymbol}) ته اړتیا لرئ چې د ګاز فیس پرې کړئ (~0.001 ${gasSymbol}).`
        : `برای ارسال توکن در شبکه ${net}، به مقدار اندکی ارز بومی (${gasSymbol}) (~0.001 ${gasSymbol}) جهت پرداخت کارمزد استخراج‌کنندگان نیاز دارید.`;
      throw new Error(msg);
    }

    onProgress?.(
      lang === 'ps'
        ? "د سمارټ قرارداد غوښتنه او د توکن لیږدول..."
        : lang === 'en'
        ? "Calling smart contract & transferring tokens..."
        : "در حال فراخوانی قرارداد هوشمند و انتقال توکن..."
    );
    const parsedAmount = ethers.parseUnits(amount.toString(), tokenObj.decimals);
    const tx = await tokenContract.transfer(recipientAddress, parsedAmount);

    onProgress?.(
      lang === 'ps'
        ? "معامله بلاکچین ته واستول شوه! د بلاک تایید ته انتظار..."
        : lang === 'en'
        ? "Transaction broadcasted to blockchain! Awaiting block confirmation..."
        : "تراکنش به بلاکچین ارسال شد! در انتظار تایید استخراج‌کنندگان..."
    );
    const receipt = await tx.wait(1);
    const txHash = tx.hash;
    const blockNumber = receipt?.blockNumber || (await provider.getBlockNumber());

    return {
      success: true,
      txHash,
      explorerUrl: getBlockchainExplorerUrl(net, txHash),
      blockNumber,
      fromAddress: senderAddress,
      toAddress: recipientAddress,
      amount,
      asset: cleanAsset,
      network: net,
      gasFeeUsed: `~0.0004 ${gasSymbol}`,
      isRealOnChain: true
    };
  }
}

export interface RealSwapResult {
  success: boolean;
  txHash: string;
  explorerUrl: string;
  blockNumber?: number;
  fromAddress: string;
  toAddress: string;
  fromCoin: string;
  toCoin: string;
  fromAmount: number;
  toAmount: number;
  network: string;
  gasFeeUsed?: string;
  isRealOnChain: boolean;
  routerAddress?: string;
  error?: string;
}

/**
 * Checks if the user's on-chain wallet has enough token and gas (BNB)
 * to execute a 100% real blockchain DEX swap on PancakeSwap BSC.
 */
export async function checkOnChainSwapPrerequisites(
  address: string,
  fromCoin: string,
  amount: number,
  network: string = 'BEP20'
): Promise<{
  hasEnoughBalance: boolean;
  hasEnoughGas: boolean;
  tokenBalance: number;
  gasBalance: number;
  gasSymbol: string;
  isReady: boolean;
  errorMessage?: string;
}> {
  const net = (network || 'BEP20').toUpperCase();
  const cleanFrom = (fromCoin || 'BNB').toUpperCase();
  const gasSymbol = net === 'ERC20' ? 'ETH' : 'BNB';

  if (!address || !ethers.isAddress(address)) {
    return {
      hasEnoughBalance: false,
      hasEnoughGas: false,
      tokenBalance: 0,
      gasBalance: 0,
      gasSymbol,
      isReady: false,
      errorMessage: 'آدرس کیف‌پول نامعتبر است'
    };
  }

  const { tokenBalance, gasBalance, hasEnoughGas } = await checkOnChainBalanceAndGas(address, cleanFrom, net);

  // If selling native BNB: user needs amount + gas (~0.001 BNB)
  let hasEnoughBalance = false;
  if (cleanFrom === 'BNB' && net === 'BEP20') {
    hasEnoughBalance = gasBalance >= (amount + 0.0005);
  } else {
    hasEnoughBalance = tokenBalance >= amount;
  }

  const isReady = hasEnoughBalance && hasEnoughGas;

  return {
    hasEnoughBalance,
    hasEnoughGas,
    tokenBalance,
    gasBalance,
    gasSymbol,
    isReady
  };
}

/**
 * Executes a 100% REAL on-chain cryptocurrency swap directly on the Binance Smart Chain (BSC)
 * using the official PancakeSwap V2 Router decentralized exchange (DEX) smart contract!
 * 
 * Works for:
 * - BNB -> USDT: swapExactETHForTokensSupportingFeeOnTransferTokens
 * - USDT -> BNB: approve + swapExactTokensForETHSupportingFeeOnTransferTokens
 * - Token -> Token (e.g. BTCB, ETH, USDC -> USDT): approve + swapExactTokensForTokensSupportingFeeOnTransferTokens
 */
export async function executeRealBlockchainSwap(params: {
  mnemonic: string;
  fromCoin: string;
  toCoin: string;
  amount: number;
  expectedToAmount?: number;
  network?: string;
  lang?: 'en' | 'fa' | 'ps';
  onProgress?: (message: string) => void;
}): Promise<RealSwapResult> {
  const { mnemonic, fromCoin, toCoin, amount, expectedToAmount = 0, network = 'BEP20', lang = 'fa', onProgress } = params;
  const net = (network || 'BEP20').toUpperCase();
  const cleanFrom = (fromCoin || 'BNB').toUpperCase();
  const cleanTo = (toCoin || 'USDT').toUpperCase();

  const getMsg = (key: string, extra?: string) => {
    switch (key) {
      case 'connecting':
        return lang === 'ps'
          ? 'د بایننس سمارټ چین (BSC) نودونو سره د چټک او خوندي اتصال ټینګول...'
          : lang === 'en'
          ? 'Connecting securely to Binance Smart Chain (BSC) nodes...'
          : 'برقراری اتصال امن با نودهای بلاکچین اصلی بایننس (BSC)...';
      case 'keyGen':
        return lang === 'ps'
          ? 'د خصوصي کیلي تولید او د PancakeSwap DEX قرارداد هوښیاره پیژندنه...'
          : lang === 'en'
          ? 'Deriving private key & connecting to PancakeSwap DEX Router...'
          : 'تولید کلید خصوصی و اتصال به قرارداد هوشمند صرافی غیرمتمرکز PancakeSwap V2...';
      case 'checkingBal':
        return lang === 'ps'
          ? 'د آن‌چین بیلانس او د شبکې ګاز کارمزد پلټنه...'
          : lang === 'en'
          ? 'Inspecting on-chain balance & verifying network gas fees...'
          : 'بررسی موجودی آن‌چین والت و اعتبارسنجی کارمزد گس استخراج‌کنندگان...';
      case 'approving':
        return lang === 'ps'
          ? `د ${cleanFrom} توکن اجازه ورکول د PancakeSwap سمارټ تړون ته...`
          : lang === 'en'
          ? `Approving ${cleanFrom} allowance for PancakeSwap Router...`
          : `در حال تایید دسترسی به توکن ${cleanFrom} در قرارداد هوشمند (Approve)...`;
      case 'approved':
        return lang === 'ps'
          ? 'د توکن اجازه تایید شوه! د معاملی جوړول...'
          : lang === 'en'
          ? 'Token approval confirmed! Building swap transaction...'
          : 'تایید دسترسی قرارداد هوشمند با موفقیت ثبت شد! در حال ساخت تراکنش سواپ...';
      case 'signing':
        return lang === 'ps'
          ? 'د کریپټوګرافیک معامله لاسلیک کول او د BSC ماینرانو حوض ته استول...'
          : lang === 'en'
          ? 'Cryptographically signing swap transaction & broadcasting to BSC mempool...'
          : 'امضای کریپتوگرافیک معامله با کلید خصوصی والت و انتشار در استخر تراکنش‌های BSC...';
      case 'broadcasted':
        return lang === 'ps'
          ? 'معامله په بلاکچین کې خپره شوه! د تایید بلاک ته انتظار...'
          : lang === 'en'
          ? 'Transaction broadcasted to BSC! Awaiting block confirmation...'
          : 'تراکنش ۱۰۰٪ واقعی در شبکه بلاکچین منتشر شد! در انتظار تایید ماینرها (Block Confirmation)...';
      case 'confirmed':
        return lang === 'ps'
          ? 'معامله په ۱۰۰٪ واقعي ډول په بلاکچین کې تایید او ثبت شوه!'
          : lang === 'en'
          ? 'Swap successfully confirmed and finalized on blockchain (BscScan)!'
          : 'معامله با موفقیت ۱۰۰٪ بر روی شبکه بلاکچین بایننس تایید و ثبت شد!';
      default:
        return extra || '';
    }
  };

  onProgress?.(getMsg('connecting'));

  // 1. First priority: Execute via Backend Server Proxy with optimal RPC & gas optimization
  try {
    const serverResp = await fetch('/api/blockchain/swap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mnemonic,
        fromCoin: cleanFrom,
        toCoin: cleanTo,
        amount,
        expectedToAmount,
        network: net
      })
    }).catch(() => null);

    if (serverResp && serverResp.ok) {
      const data = await serverResp.json();
      if (data && data.success && data.txHash) {
        onProgress?.(getMsg('confirmed'));
        return {
          success: true,
          txHash: data.txHash,
          explorerUrl: data.explorerUrl || getBlockchainExplorerUrl(net, data.txHash),
          blockNumber: data.blockNumber,
          fromAddress: data.fromAddress,
          toAddress: data.toAddress || data.fromAddress,
          fromCoin: cleanFrom,
          toCoin: cleanTo,
          fromAmount: amount,
          toAmount: data.toAmount || expectedToAmount,
          network: data.network || 'BNB Smart Chain (BEP20)',
          gasFeeUsed: data.gasFeeUsed || '~0.0007 BNB',
          isRealOnChain: true,
          routerAddress: PANCAKESWAP_ROUTER_ADDRESS
        };
      } else if (data && data.error) {
        throw new Error(data.error);
      }
    }
  } catch (err: any) {
    // If it's a substantive business error from the server, throw it
    if (err?.message && !err.message.includes('fetch')) {
      throw err;
    }
  }

  // 2. Direct browser RPC execution using ethers.js and cryptographic private key derived from mnemonic
  onProgress?.(getMsg('keyGen'));
  const cleanMnemonic = (mnemonic || '').trim().toLowerCase().replace(/\s+/g, ' ');
  let hdWallet: ethers.HDNodeWallet;
  try {
    hdWallet = ethers.HDNodeWallet.fromPhrase(cleanMnemonic);
  } catch (e) {
    throw new Error(lang === 'fa' ? 'عبارت بازیابی کیف‌پول (۱۲ کلمه) نامعتبر است' : 'Invalid 12-word mnemonic phrase');
  }

  const isBsc = net === 'BEP20' || net.includes('BSC') || net.includes('BINANCE');
  const chainId = isBsc ? 56 : 1;
  const rpcUrls = isBsc ? RPC_ENDPOINTS.BSC : RPC_ENDPOINTS.ETH;
  const routerAddress = isBsc ? PANCAKESWAP_ROUTER_ADDRESS : UNISWAP_V2_ROUTER_ADDRESS;
  const wrappedNative = isBsc ? WBNB_ADDRESS : WETH_ADDRESS;
  const gasSymbol = isBsc ? 'BNB' : 'ETH';

  const provider = await getWorkingProvider(rpcUrls, chainId);
  if (!provider) {
    throw new Error(
      lang === 'fa'
        ? `اتصال به نودهای بلاکچین شبکه ${net} برقرار نشد. لطفاً چند لحظه بعد مجدداً امتحان فرمایید.`
        : `Could not connect to ${net} RPC nodes. Please retry in a moment.`
    );
  }

  const signer = new ethers.Wallet(hdWallet.privateKey, provider);
  const userAddress = await signer.getAddress();

  onProgress?.(getMsg('checkingBal'));

  // Native gas balance
  const nativeGasRaw = await provider.getBalance(userAddress).catch(() => BigInt(0));
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice || BigInt(3000000000);

  const routerContract = new ethers.Contract(routerAddress, DEX_ROUTER_ABI, signer);
  const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 minutes from now

  // Resolve contract addresses
  const getTokenContractInfo = (sym: string) => {
    if (sym === 'BNB' || sym === 'ETH') return null; // Native
    const tokenKey = `${isBsc ? 'BSC' : 'ETH'}_${sym}`;
    return TOKEN_CONTRACTS[tokenKey] || null;
  };

  const fromTokenInfo = getTokenContractInfo(cleanFrom);
  const toTokenInfo = getTokenContractInfo(cleanTo);

  // Case A: Selling Native BNB to receive BEP20 USDT (or another token)
  if (!fromTokenInfo && (cleanFrom === 'BNB' || cleanFrom === 'ETH')) {
    const toAddressContract = toTokenInfo?.address || TOKEN_CONTRACTS.BSC_USDT.address;
    const path = [wrappedNative, toAddressContract];
    const amountWei = ethers.parseEther(amount.toString());
    const minGasRequired = gasPrice * BigInt(260000);

    if (nativeGasRaw < (amountWei + minGasRequired)) {
      const avail = parseFloat(ethers.formatEther(nativeGasRaw)).toFixed(4);
      throw new Error(
        lang === 'fa'
          ? `موجودی آن‌چین شما در شبکه بایننس (${avail} ${gasSymbol}) برای ارسال ${amount} ${gasSymbol} به قرارداد هوشمند و پرداخت کارمزد گس کافی نیست.`
          : `Insufficient on-chain ${gasSymbol} balance (${avail}) for swap amount (${amount}) and gas.`
      );
    }

    onProgress?.(getMsg('signing'));

    const tx = await routerContract.swapExactETHForTokensSupportingFeeOnTransferTokens(
      0, // accept any slippage for direct execution
      path,
      userAddress,
      deadline,
      {
        value: amountWei,
        gasLimit: 280000
      }
    );

    onProgress?.(getMsg('broadcasted'));
    const receipt = await tx.wait(1);
    const txHash = tx.hash;
    const blockNumber = receipt?.blockNumber || (await provider.getBlockNumber());
    const gasUsed = receipt?.gasUsed ? `${parseFloat(ethers.formatEther(receipt.gasUsed * (receipt.gasPrice || gasPrice))).toFixed(5)} ${gasSymbol}` : `~0.0006 ${gasSymbol}`;

    onProgress?.(getMsg('confirmed'));

    return {
      success: true,
      txHash,
      explorerUrl: getBlockchainExplorerUrl(net, txHash),
      blockNumber,
      fromAddress: userAddress,
      toAddress: userAddress,
      fromCoin: cleanFrom,
      toCoin: cleanTo,
      fromAmount: amount,
      toAmount: expectedToAmount,
      network: isBsc ? 'BNB Smart Chain (BEP20)' : 'Ethereum (ERC20)',
      gasFeeUsed: gasUsed,
      isRealOnChain: true,
      routerAddress
    };
  }

  // Case B: Selling a Token (e.g. USDT) to receive Native BNB
  if (fromTokenInfo && (!toTokenInfo && (cleanTo === 'BNB' || cleanTo === 'ETH'))) {
    const fromContract = new ethers.Contract(fromTokenInfo.address, ERC20_ABI, signer);
    const fromDecimals = fromTokenInfo.decimals || 18;
    const amountRaw = ethers.parseUnits(amount.toString(), fromDecimals);

    // Verify token balance
    const tokenBalRaw = await fromContract.balanceOf(userAddress).catch(() => BigInt(0));
    const tokenBal = parseFloat(ethers.formatUnits(tokenBalRaw, fromDecimals));
    if (tokenBal < amount) {
      throw new Error(
        lang === 'fa'
          ? `موجودی آن‌چین ${cleanFrom} در کیف‌پول شما (${tokenBal.toFixed(4)}) کمتر از مبلغ معامله (${amount}) است.`
          : `Your on-chain ${cleanFrom} balance (${tokenBal.toFixed(4)}) is less than swap amount (${amount}).`
      );
    }

    // Verify native gas balance
    if (nativeGasRaw < (gasPrice * BigInt(180000))) {
      throw new Error(
        lang === 'fa'
          ? `برای تعامل با قرارداد هوشمند PancakeSwap در شبکه BSC، نیاز به حداقل ~0.001 BNB کارمزد گس در کیف‌پول خود دارید.`
          : `A small amount of native ${gasSymbol} (~0.001) is required to pay network gas fees.`
      );
    }

    // Step 1: Check and Approve Allowance if needed
    const currentAllowance = await fromContract.allowance(userAddress, routerAddress).catch(() => BigInt(0));
    if (currentAllowance < amountRaw) {
      onProgress?.(getMsg('approving'));
      const approveTx = await fromContract.approve(routerAddress, ethers.MaxUint256, { gasLimit: 80000 });
      await approveTx.wait(1);
      onProgress?.(getMsg('approved'));
    }

    // Step 2: Execute swapExactTokensForETHSupportingFeeOnTransferTokens
    onProgress?.(getMsg('signing'));
    const path = [fromTokenInfo.address, wrappedNative];
    const tx = await routerContract.swapExactTokensForETHSupportingFeeOnTransferTokens(
      amountRaw,
      0,
      path,
      userAddress,
      deadline,
      { gasLimit: 280000 }
    );

    onProgress?.(getMsg('broadcasted'));
    const receipt = await tx.wait(1);
    const txHash = tx.hash;
    const blockNumber = receipt?.blockNumber || (await provider.getBlockNumber());
    const gasUsed = receipt?.gasUsed ? `${parseFloat(ethers.formatEther(receipt.gasUsed * (receipt.gasPrice || gasPrice))).toFixed(5)} ${gasSymbol}` : `~0.0007 ${gasSymbol}`;

    onProgress?.(getMsg('confirmed'));

    return {
      success: true,
      txHash,
      explorerUrl: getBlockchainExplorerUrl(net, txHash),
      blockNumber,
      fromAddress: userAddress,
      toAddress: userAddress,
      fromCoin: cleanFrom,
      toCoin: cleanTo,
      fromAmount: amount,
      toAmount: expectedToAmount,
      network: isBsc ? 'BNB Smart Chain (BEP20)' : 'Ethereum (ERC20)',
      gasFeeUsed: gasUsed,
      isRealOnChain: true,
      routerAddress
    };
  }

  // Case C: Token to Token (e.g. BTCB -> USDT, USDC -> USDT, etc.)
  if (fromTokenInfo && toTokenInfo) {
    const fromContract = new ethers.Contract(fromTokenInfo.address, ERC20_ABI, signer);
    const fromDecimals = fromTokenInfo.decimals || 18;
    const amountRaw = ethers.parseUnits(amount.toString(), fromDecimals);

    // Verify token balance
    const tokenBalRaw = await fromContract.balanceOf(userAddress).catch(() => BigInt(0));
    const tokenBal = parseFloat(ethers.formatUnits(tokenBalRaw, fromDecimals));
    if (tokenBal < amount) {
      throw new Error(
        lang === 'fa'
          ? `موجودی آن‌چین ${cleanFrom} در کیف‌پول شما (${tokenBal.toFixed(4)}) کمتر از مبلغ معامله (${amount}) است.`
          : `Your on-chain ${cleanFrom} balance (${tokenBal.toFixed(4)}) is less than swap amount (${amount}).`
      );
    }

    if (nativeGasRaw < (gasPrice * BigInt(200000))) {
      throw new Error(
        lang === 'fa'
          ? `برای اجرای تراکنش در صرافی غیرمتمرکز، نیاز به حداقل ~0.001 ${gasSymbol} جهت کارمزد شبکه دارید.`
          : `A small amount of native ${gasSymbol} is required to pay network gas fees.`
      );
    }

    // Step 1: Check and Approve
    const currentAllowance = await fromContract.allowance(userAddress, routerAddress).catch(() => BigInt(0));
    if (currentAllowance < amountRaw) {
      onProgress?.(getMsg('approving'));
      const approveTx = await fromContract.approve(routerAddress, ethers.MaxUint256, { gasLimit: 80000 });
      await approveTx.wait(1);
      onProgress?.(getMsg('approved'));
    }

    // Step 2: Swap
    onProgress?.(getMsg('signing'));
    const path = [fromTokenInfo.address, wrappedNative, toTokenInfo.address];
    const tx = await routerContract.swapExactTokensForTokensSupportingFeeOnTransferTokens(
      amountRaw,
      0,
      path,
      userAddress,
      deadline,
      { gasLimit: 320000 }
    );

    onProgress?.(getMsg('broadcasted'));
    const receipt = await tx.wait(1);
    const txHash = tx.hash;
    const blockNumber = receipt?.blockNumber || (await provider.getBlockNumber());
    const gasUsed = receipt?.gasUsed ? `${parseFloat(ethers.formatEther(receipt.gasUsed * (receipt.gasPrice || gasPrice))).toFixed(5)} ${gasSymbol}` : `~0.0008 ${gasSymbol}`;

    onProgress?.(getMsg('confirmed'));

    return {
      success: true,
      txHash,
      explorerUrl: getBlockchainExplorerUrl(net, txHash),
      blockNumber,
      fromAddress: userAddress,
      toAddress: userAddress,
      fromCoin: cleanFrom,
      toCoin: cleanTo,
      fromAmount: amount,
      toAmount: expectedToAmount,
      network: isBsc ? 'BNB Smart Chain (BEP20)' : 'Ethereum (ERC20)',
      gasFeeUsed: gasUsed,
      isRealOnChain: true,
      routerAddress
    };
  }

  throw new Error(
    lang === 'fa'
      ? `جفت‌ارز معاملاتی ${cleanFrom}/${cleanTo} در قرارداد هوشمند صرافی غیرمتمرکز پشتیبانی نمی‌شود.`
      : `Pair ${cleanFrom}/${cleanTo} is not supported on this DEX router.`
  );
}
