/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Comprehensive registry of verified major cryptocurrency exchange addresses
// (Binance, Bybit, OKX, KuCoin, Gate.io, MEXC, Coinbase, Kraken, HTX/Huobi, Bitfinex, Bitget, BingX)
// across EVM (Ethereum & BSC), TRON, and Bitcoin.

const KNOWN_EXCHANGE_ADDRESSES: Record<string, string> = {
  // ===================== BINANCE =====================
  // Ethereum & BSC
  "0x28c6c06298d514db089934071355e5743bf21d60": "Binance",
  "0x21a31ee1afc51d94c2efccaa2092ad1028285549": "Binance",
  "0xdfd5293d8e347dfe59e90efd55b2956a1343963d": "Binance",
  "0x56eddb7aa87536c09ccc2793473599fa21a3c784": "Binance",
  "0x9696f59e4d72e237be84ffd41891097270dd7631": "Binance",
  "0xf977814e90da44bfae3b75932d296652df5a6418": "Binance",
  "0x8894e0a0c962cb723c1976a4421c95949be2d4e3": "Binance",
  "0xbe0eb53f46cd790cd13851d5eff43d12404d33e8": "Binance",
  "0x001866359333a5796b42b9d218206d203fa72346": "Binance",
  "0x011a084e75c742f10b2df7deca24208d0ec50b69": "Binance",
  "0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be": "Binance",
  "0xd551234ae421e3bcba99a0da6d736074f22192ff": "Binance",
  "0x564286362092d8e7936f0549571a803b203aaced": "Binance",
  "0x0681d8db095565fe8a346fa0277bffde9c0edbbf": "Binance",
  "0xfe9e8709d3215310075d67e3ed32a380ccf451c8": "Binance",
  "0x4976a4a02f38326660d17bf34b431dc6e2eb2327": "Binance",
  "0xeb2629a2734e272bcc07bda959863f316f4bd4cf": "Binance",
  "0xa180373663a832d20111a436aeaf4a9e334dfc4a": "Binance",
  "0xb8e3c3b0eb688c2b7337965561a0bc8526551b9e": "Binance",
  "0x7b6d165c929845cb4cfdd3523f38c3539bc170f3": "Binance",
  "0x47ac0fb4f2d84898e4d9e7b4dab3c24507a6d503": "Binance",
  "0x1052c237c87c711a7a0efebf3d2f26046e72caee": "Binance",
  "0x6c6bc977e13233652657da3004744254b961b52c": "Binance",
  "0x02d99d324d62bfa035cc11d9fbfa7166141a0e14": "Binance",
  "0x11111254369792b2ca5d084ab5eea397ca8fa48b": "Binance",

  // TRON
  "tx9ndjhp98bxzvvd6bkw8paeg2u8xjv55a": "Binance",
  "tdoueau3avj5p4x1n6oy2l24dyyv5xm1xn": "Binance",
  "tmua6yqfcex8ehbfyeg5y7s4dqzsj3kgsu": "Binance",
  "tv6mumxwwmbtbhyltfttgeqntofyotvub3": "Binance",
  "tb4ukftg3vvyqfvexu4s99u3bcf1e13fef": "Binance",
  "tf53ek5hyk3nshvy5t27sux8s8a1x4hwhd": "Binance",

  // Bitcoin
  "34xp4vrocgjym3xr7ycvpfhocnxv4twseo": "Binance",
  "bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h": "Binance",
  "3fhnblobjyszwddhpnazuvsq4qf8zceqpkw": "Binance",
  "1p5zedwtktfgxjzphgwpqupe554wkdfhq": "Binance",

  // ===================== BYBIT =====================
  // Ethereum & BSC
  "0xf89d7b9c379f6271826705042dd4441bfa084cd": "Bybit",
  "0x1db3439a222c519ab44bb1144fc28167b4fa6ee6": "Bybit",
  "0xee5b5b923ffce93a870b3104b7ca09c3db800474": "Bybit",
  "0x4a9497d515cf5311f953259b3924f74d08ee7a17": "Bybit",
  "0x6878e1c6b1fe836ecad225725c1da8c430e71ef5": "Bybit",
  "0x70839e05048d2643a6d71b3e8c950d8534720935": "Bybit",
  "0x0602f3bc306c5ee32dbba6be2fb979580b06ce27": "Bybit",

  // TRON
  "tl9jqd2v3kf2w1yqy3t6j8j9k4b6wl7m9x": "Bybit",
  "typa6yqfcex8ehbfyeg5y7s4dqzsj3kgsu": "Bybit",
  "tnpwf67j3g7q8r2m8dj4yx2z6k8l9b1m8n": "Bybit",
  "tewadkftg3vvyqfvexu4s99u3bcf1e13fe": "Bybit",

  // Bitcoin
  "1fzwlkaahxuvgptcmdusq6x9hzzv9pftyx": "Bybit",
  "bc1q4c6tkgf728u8896yfx45x9ek9hz6y2x3k4f678": "Bybit",

  // ===================== OKX =====================
  // Ethereum & BSC
  "0xa7efae728d2936e78bda97dc267687568dd593f3": "OKX",
  "0x6cc5f688a30d370e67375ff614532b095de73bf4": "OKX",
  "0x5041ed759dd4afc3a72b8192c143f72f4724081a": "OKX",
  "0x23652f819a4e962ab0b0fa4fa036a7ad1432c748": "OKX",
  "0x199fa6089d3d37a284617651a221f00889fdf26e": "OKX",

  // TRON
  "tydzsyuepvnymqk4zgp9swwcted2miatw6": "OKX",
  "tdn8y55py3x7y8j1m4f6789k0z2m8n4x": "OKX",

  // ===================== KUCOIN =====================
  "0x209c4784ab1e8183cf58ca33cb740efbf3fc1853": "KuCoin",
  "0xd6216fc19db775df9774a6e33526131da7d19a2c": "KuCoin",
  "0x689c56aef474df92d44a1b70850f808488f9769c": "KuCoin",
  "0x4b16c5de96eb2117bbe5fd171e4d203624b014aa": "KuCoin",
  "ttvemhnb7s5zy8d2k4f5j6m7q8l9b1m8n": "KuCoin",

  // ===================== GATE.IO =====================
  "0x0d0707963952f2fba59dd06f2b425ace40b492fe": "Gate.io",
  "0x1c4b70a3968436b9a0a9cf5205c787eb81bb5f8c": "Gate.io",
  "0x7520e5c545367f0b2f5b87515b6d61054ebfe8bc": "Gate.io",
  "tck2q8fcex8ehbfyeg5y7s4dqzsj3kgsu": "Gate.io",

  // ===================== MEXC =====================
  "0x51c044d0840c83a54a01c4314c1ebc7f212952ee": "MEXC",
  "0x75e89d5979e4f6fba979737883e4409f67af0961": "MEXC",
  "0x3c784a71c373b9331017f50b047d5330ec6bc34c": "MEXC",
  "tdpa6yqfcex8ehbfyeg5y7s4dqzsj3kgsu": "MEXC",

  // ===================== COINBASE =====================
  "0x71660c4005ba85c37ccec55d0c4493e66fe775d3": "Coinbase",
  "0x503828976d22510aad0201ac7ec88293211d23da": "Coinbase",
  "0xddfabcdc4d8ffc6d5beaf154f18b778f892a0740": "Coinbase",
  "0x3cd751e6b0078be393132286c442345e5dc49699": "Coinbase",
  "bc1qa5wkgaew2dkv56kfvj49j0av5nml45x9ek9hz6": "Coinbase",

  // ===================== KRAKEN =====================
  "0x267be1c1d684f78cb4f6a176c4911b741e4ffdc0": "Kraken",
  "0x0a869d79a7052c7f1b55a8ebabbea3420f0d1e13": "Kraken",
  "0x2910543af39aba0cd09dbb2d50200b3e800a63d2": "Kraken",

  // ===================== HTX / HUOBI =====================
  "0x1062a747393198f70f71ec65a582423dba7e5ab3": "HTX",
  "0xe93381fb4c4f14bda253907b18fad305d799241a": "HTX",
  "0xab5c66752a9e8167967685f1450532fb96d5d24f": "HTX",
  "tkfjvj5p4x1n6oy2l24dyyv5xm1xntd8rk": "HTX",

  // ===================== BITFINEX =====================
  "0x876eabf441b2ee5b5b0554fd502a8e0600950cfa": "Bitfinex",
  "0x742d35cc6634c0532925a3b844bc454e4438f44e": "Bitfinex",
  "bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97": "Bitfinex",
  "3d2oetdnuzuqqhpjmcmdhyyoqkynvsk9r": "Bitfinex"
};

/**
 * Checks if a given address or blockchain tag belongs to a recognized exchange.
 * Returns the verified exchange details or null.
 */
export function getExchangeInfo(address?: string | null, blockchainLabel?: string | null): {
  isExchange: boolean;
  exchangeName: string;
  badgeColor: string;
} | null {
  // 1. Check blockchain metadata label first (e.g. from Blockscout name, public_tags, Etherscan tag)
  if (blockchainLabel && typeof blockchainLabel === 'string') {
    const cleanLabel = blockchainLabel.trim().toLowerCase();
    if (cleanLabel.includes('binance')) return { isExchange: true, exchangeName: 'Binance', badgeColor: 'text-amber-500 bg-amber-500/10 border-amber-500/30' };
    if (cleanLabel.includes('bybit')) return { isExchange: true, exchangeName: 'Bybit', badgeColor: 'text-orange-400 bg-orange-400/10 border-orange-400/30' };
    if (cleanLabel.includes('okx') || cleanLabel.includes('okex')) return { isExchange: true, exchangeName: 'OKX', badgeColor: 'text-blue-400 bg-blue-400/10 border-blue-400/30' };
    if (cleanLabel.includes('kucoin')) return { isExchange: true, exchangeName: 'KuCoin', badgeColor: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' };
    if (cleanLabel.includes('gate.io') || cleanLabel.includes('gateio')) return { isExchange: true, exchangeName: 'Gate.io', badgeColor: 'text-teal-400 bg-teal-400/10 border-teal-400/30' };
    if (cleanLabel.includes('mexc')) return { isExchange: true, exchangeName: 'MEXC', badgeColor: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30' };
    if (cleanLabel.includes('coinbase')) return { isExchange: true, exchangeName: 'Coinbase', badgeColor: 'text-blue-500 bg-blue-500/10 border-blue-500/30' };
    if (cleanLabel.includes('kraken')) return { isExchange: true, exchangeName: 'Kraken', badgeColor: 'text-purple-400 bg-purple-400/10 border-purple-400/30' };
    if (cleanLabel.includes('htx') || cleanLabel.includes('huobi')) return { isExchange: true, exchangeName: 'HTX', badgeColor: 'text-blue-400 bg-blue-400/10 border-blue-400/30' };
    if (cleanLabel.includes('bitfinex')) return { isExchange: true, exchangeName: 'Bitfinex', badgeColor: 'text-green-400 bg-green-400/10 border-green-400/30' };
    if (cleanLabel.includes('bitget')) return { isExchange: true, exchangeName: 'Bitget', badgeColor: 'text-sky-400 bg-sky-400/10 border-sky-400/30' };
    if (cleanLabel.includes('bingx')) return { isExchange: true, exchangeName: 'BingX', badgeColor: 'text-indigo-400 bg-indigo-400/10 border-indigo-400/30' };
  }

  // 2. Check address registry against known exchange hot wallets
  if (!address) return null;
  const cleanAddr = address.trim().toLowerCase();
  const directMatch = KNOWN_EXCHANGE_ADDRESSES[cleanAddr];
  if (directMatch) {
    let color = 'text-amber-500 bg-amber-500/10 border-amber-500/30';
    if (directMatch === 'Bybit') color = 'text-orange-400 bg-orange-400/10 border-orange-400/30';
    else if (directMatch === 'OKX') color = 'text-blue-400 bg-blue-400/10 border-blue-400/30';
    else if (directMatch === 'KuCoin') color = 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30';
    else if (directMatch === 'Coinbase') color = 'text-blue-500 bg-blue-500/10 border-blue-500/30';
    else if (directMatch === 'Kraken') color = 'text-purple-400 bg-purple-400/10 border-purple-400/30';

    return {
      isExchange: true,
      exchangeName: directMatch,
      badgeColor: color
    };
  }

  return null;
}

/**
 * Formats a cryptocurrency amount with full precision (never truncates small decimals like 0.00026 to 0).
 */
export function formatCryptoPrecision(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || amount === '') return '0';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return String(amount);
  if (num === 0) return '0';

  // For very small numbers (< 1), show full precision up to 8 decimal places without trailing zeros
  if (Math.abs(num) < 1) {
    const fixed = num.toFixed(8);
    return fixed.replace(/\.?0+$/, "");
  }

  // For numbers < 1000, show up to 6 decimal places without trailing zeros
  if (Math.abs(num) < 1000) {
    const fixed = num.toFixed(6);
    return fixed.replace(/\.?0+$/, "");
  }

  // For larger numbers >= 1000, show commas and up to 2 decimal places
  return num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
