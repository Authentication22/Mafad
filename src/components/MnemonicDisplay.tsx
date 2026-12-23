/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Copy, Check, ArrowLeft, ArrowRight, ShieldAlert, Eye, EyeOff, Lock } from 'lucide-react';
import { useAppLanguage } from '../utils/translations';

interface MnemonicDisplayProps {
  mnemonic: string;
  initialReferralCode?: string;
  onConfirm: (walletName: string, referralCode?: string) => void;
  onBack: () => void;
}

export default function MnemonicDisplay({ mnemonic, initialReferralCode, onConfirm, onBack }: MnemonicDisplayProps) {
  const { t, isRtl } = useAppLanguage();
  const [copied, setCopied] = useState(false);
  const [hasConfirmed, setHasConfirmed] = useState(false);
  const [reveal, setReveal] = useState(true);
  const [walletName, setWalletName] = useState("");
  const [referralCode, setReferralCode] = useState(() => {
    return initialReferralCode || localStorage.getItem('pending_invite_code') || "";
  });

  const words = mnemonic.split(' ');

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-44px)] bg-black text-[#f5f5f7] font-sans relative py-10 px-4" dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Header Back Link */}
      <div className="max-w-2xl mx-auto w-full mb-6">
        <button 
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs text-[#86868b] hover:text-[#2997ff] transition-colors cursor-pointer"
        >
          <ArrowLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
          <span>{t.backToShowcase}</span>
        </button>
      </div>

      {/* Main Card Container */}
      <div className="max-w-2xl mx-auto w-full bg-[#161617] border border-white/10 rounded-3xl p-6 sm:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative z-10">
        
        {/* Title & Badge */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-white/10 border border-white/15 rounded-2xl flex items-center justify-center mx-auto mb-4 text-[#2997ff]">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            {t.mnemonicTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[#86868b] mt-2 max-w-md mx-auto leading-relaxed">
            {t.mnemonicDesc}
          </p>
        </div>

        {/* Security Advisory Callout */}
        <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-2xl text-blue-200 text-xs leading-relaxed mb-6 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[#2997ff] shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-white block mb-0.5">{t.enclaveProtection}</span>
            {t.enclaveDesc}
          </div>
        </div>

        {/* Reveal toggle */}
        <div className="flex justify-end mb-3">
          <button
            onClick={() => setReveal(!reveal)}
            className="text-xs text-[#2997ff] hover:underline flex items-center gap-1.5 cursor-pointer font-medium"
          >
            {reveal ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>{t.hideWords}</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>{t.showWords}</span>
              </>
            )}
          </button>
        </div>

        {/* 12-Word Grid */}
        <div className="relative mb-6">
          <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-4 rounded-2xl bg-[#1c1c1e] border border-white/5 transition-all duration-300 ${!reveal ? 'blur-md select-none opacity-40' : ''}`} dir="ltr">
            {words.map((word, idx) => (
              <div 
                key={idx} 
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#242426] border border-white/5 hover:border-white/15 transition-all shadow-sm"
              >
                <span className="text-[11px] font-semibold text-[#86868b] w-5 text-right font-mono">
                  {idx + 1}.
                </span>
                <span className="text-xs font-semibold tracking-wide text-white select-all font-mono truncate" title={word}>
                  {word}
                </span>
              </div>
            ))}
          </div>

          {!reveal && (
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                onClick={() => setReveal(true)}
                className="px-5 py-2.5 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-full shadow-lg transition cursor-pointer"
              >
                {t.showWords}
              </button>
            </div>
          )}
        </div>

        {/* Copy Button */}
        <div className="flex justify-center mb-8">
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 transition-all text-xs font-medium cursor-pointer active:scale-95 text-white"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">{t.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#2997ff]" />
                <span>{t.copyKey}</span>
              </>
            )}
          </button>
        </div>

        {/* Form Inputs */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          <div>
            <label className="block text-xs font-medium text-[#86868b] mb-1.5">
              {t.accountLabel}
            </label>
            <input
              type="text"
              value={walletName}
              onChange={(e) => setWalletName(e.target.value)}
              placeholder={t.accountPlaceholder}
              className="w-full bg-[#1c1c1e] text-white text-sm px-4 py-3 rounded-xl border border-white/10 focus:border-[#2997ff] focus:ring-1 focus:ring-[#2997ff] outline-none transition placeholder-[#86868b]"
              required
            />
          </div>

          {/* Referral Code Input */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-medium text-[#86868b]">
                {t.referralCode}
              </label>
              <span className="text-[10px] text-[#2997ff] bg-[#0071e3]/10 px-2 py-0.5 rounded-full font-mono">{t.referralBonusBadge}</span>
            </div>
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="e.g. EX721364"
              className="w-full bg-[#1c1c1e] text-white font-mono tracking-wider text-sm px-4 py-3 rounded-xl border border-white/10 focus:border-[#2997ff] outline-none transition uppercase placeholder-[#86868b]"
            />
          </div>

          {/* Confirmation Checkbox */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#1c1c1e] hover:bg-[#242426] cursor-pointer select-none border border-white/5 transition mt-2">
            <input 
              type="checkbox"
              checked={hasConfirmed}
              onChange={(e) => setHasConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0071e3] rounded cursor-pointer shrink-0"
            />
            <span className="text-xs text-[#d2d2d7] leading-relaxed">
              {t.confirmMnemonicSaved}
            </span>
          </label>

          {/* Submit Button */}
          <div className="pt-4">
            <button
              onClick={() => onConfirm(walletName.trim(), referralCode.trim())}
              disabled={!hasConfirmed || !walletName.trim()}
              id="btn-confirm-mnemonic"
              className={`w-full py-3.5 rounded-full font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                hasConfirmed && walletName.trim()
                  ? 'bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-lg active:scale-[0.99]' 
                  : 'bg-white/10 text-[#86868b] cursor-not-allowed opacity-60'
              }`}
            >
              <span>{t.continueTerminal}</span>
              <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
