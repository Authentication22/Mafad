/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  ArrowLeft, 
  ArrowRight, 
  Clipboard, 
  Trash2, 
  KeyRound, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles,
  AlertTriangle
} from 'lucide-react';
import { 
  parseMnemonic, 
  isValidBip39Word, 
  getSpellingSuggestions, 
  validateMnemonicWords 
} from '../utils/cryptoUtils';
import { useAppLanguage } from '../utils/translations';

interface MnemonicImportProps {
  onImport: (mnemonic: string) => Promise<boolean> | void;
  onBack: () => void;
}

export default function MnemonicImport({ onImport, onBack }: MnemonicImportProps) {
  const { t, isRtl } = useAppLanguage();
  const [inputs, setInputs] = useState<string[]>(Array(12).fill(""));
  const [touchedIndices, setTouchedIndices] = useState<boolean[]>(Array(12).fill(false));
  const [activeFocusedIndex, setActiveFocusedIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleInputChange = (index: number, val: string) => {
    const updated = [...inputs];
    // Keep only lowercase latin letters
    updated[index] = val.trim().toLowerCase().replace(/[^a-z]/g, "");
    setInputs(updated);

    const nextTouched = [...touchedIndices];
    nextTouched[index] = true;
    setTouchedIndices(nextTouched);

    setError(null);
  };

  const applySuggestion = (index: number, suggestedWord: string) => {
    const updated = [...inputs];
    updated[index] = suggestedWord.toLowerCase();
    setInputs(updated);

    const nextTouched = [...touchedIndices];
    nextTouched[index] = true;
    setTouchedIndices(nextTouched);

    setError(null);

    // Focus next input if available
    if (index < 11) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleInputPaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const words = parseMnemonic(pastedText);
    if (words.length > 0) {
      const updated = [...inputs];
      const nextTouched = [...touchedIndices];
      let fillCount = 0;
      for (let i = index; i < 12 && fillCount < words.length; i++) {
        updated[i] = words[fillCount].toLowerCase().replace(/[^a-z]/g, "");
        nextTouched[i] = true;
        fillCount++;
      }
      setInputs(updated);
      setTouchedIndices(nextTouched);
      setError(null);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && inputs[index]) {
      e.preventDefault();
      // If user typed a misspelled word and there's a strong suggestion, pressing Tab/Enter might be intended
      if (index < 11) {
        inputRefs.current[index + 1]?.focus();
      }
    } else if (e.key === 'Backspace' && !inputs[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePasteFull = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const words = parseMnemonic(text);
      if (words.length >= 12) {
        setInputs(words.slice(0, 12));
        setTouchedIndices(Array(12).fill(true));
        setError(null);
      } else if (words.length > 0) {
        const updated = [...inputs];
        const nextTouched = [...touchedIndices];
        for (let i = 0; i < Math.min(words.length, 12); i++) {
          updated[i] = words[i];
          nextTouched[i] = true;
        }
        setInputs(updated);
        setTouchedIndices(nextTouched);
        setError(null);
      } else {
        setError(t.fillAll12Words || t.importDesc);
      }
    } catch (err) {
      setError(t.fillAll12Words || t.importDesc);
    }
  };

  const handleClear = () => {
    setInputs(Array(12).fill(""));
    setTouchedIndices(Array(12).fill(false));
    setError(null);
    inputRefs.current[0]?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Mark all as touched on submit
    setTouchedIndices(Array(12).fill(true));

    const cleaned = inputs.map(w => w.trim().toLowerCase());
    const emptyCount = cleaned.filter(w => w.length === 0).length;

    // 1. Check if all 12 words are entered
    if (emptyCount > 0) {
      const firstEmpty = cleaned.findIndex(w => w.length === 0);
      setError(t.fillAll12Words || "لطفاً تمام ۱۲ کلمه را کامل وارد نمایید.");
      if (firstEmpty !== -1) {
        inputRefs.current[firstEmpty]?.focus();
      }
      return;
    }

    // 2. Perform rigorous BIP-39 spelling check
    const validation = validateMnemonicWords(cleaned);

    if (validation.invalidWords.length > 0) {
      // Focus the first invalid word
      const firstInvalidIdx = validation.invalidWords[0].index;
      inputRefs.current[firstInvalidIdx]?.focus();

      const invalidListStr = validation.invalidWords
        .map(item => `${(t as any).wordNumber || 'کلمه'} ${item.index + 1} («${item.word}»)${item.suggestions.length > 0 ? ` [${(t as any).suggestionLabel || 'پیشنهاد:'} ${item.suggestions.join(', ')}]` : ''}`)
        .join(' - ');

      setError(`${t.spellingError || 'املای کلمه(های) مشخص‌شده اشتباه است. لطفاً کلمات را بررسی و تصحیح نمایید.'}: ${invalidListStr}`);
      return;
    }

    // 3. Check BIP-39 Checksum validity
    if (!validation.isChecksumValid) {
      setError(t.invalidChecksumMsg || "ترتیب یا چک‌سام عبارت بازیابی نامعتبر است. لطفاً ترتیب کلمات را بررسی کنید.");
      return;
    }

    // 4. Words are 100% valid BIP-39 with correct spelling and checksum! Proceed to import.
    setIsSubmitting(true);
    try {
      const result = await onImport(cleaned.join(" "));
      if (result === false) {
        setError(t.walletNotFoundMsg || "حسابی با این عبارت ۱۲ کلمه‌ای یافت نشد. لطفاً از صحت کلمات اطمینان حاصل کنید.");
      }
    } catch (err) {
      setError(t.walletNotFoundMsg || t.importDesc);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Find all current spelling errors for live summary
  const currentInvalidWords = inputs
    .map((word, idx) => ({ word: word.trim().toLowerCase(), idx }))
    .filter(item => item.word.length > 0 && !isValidBip39Word(item.word))
    .map(item => ({
      ...item,
      suggestions: getSpellingSuggestions(item.word, 3)
    }));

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

      {/* Main Apple Card Container */}
      <div className="max-w-2xl mx-auto w-full bg-[#161617] border border-white/10 rounded-3xl p-6 sm:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative z-10">
        
        {/* Title */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-white/10 border border-white/15 rounded-2xl flex items-center justify-center mx-auto mb-4 text-[#2997ff]">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            {t.importTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[#86868b] mt-2 max-w-md mx-auto leading-relaxed">
            {t.importDesc}
          </p>
        </div>

        {/* Action Bar (Paste / Clear) */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={handlePasteFull}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs text-[#2997ff] font-medium transition cursor-pointer"
          >
            <Clipboard className="w-3.5 h-3.5" />
            <span>{t.pastePhrase}</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 text-xs text-[#86868b] hover:text-white transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.clearAll}</span>
          </button>
        </div>

        {/* 12-Word Inputs */}
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#1c1c1e] border border-white/5 mb-6" dir="ltr">
            {inputs.map((val, idx) => {
              const cleanWord = val.trim().toLowerCase();
              const isFilled = cleanWord.length > 0;
              const isWordValid = isFilled && isValidBip39Word(cleanWord);
              const isWordInvalid = isFilled && !isWordValid;
              const suggestions = isWordInvalid ? getSpellingSuggestions(cleanWord, 2) : [];
              const isFocused = activeFocusedIndex === idx;

              let borderClass = "border-white/5 bg-[#242426]";
              if (isWordInvalid) {
                borderClass = "border-rose-500/60 bg-rose-500/10 shadow-[0_0_12px_rgba(244,63,94,0.15)]";
              } else if (isWordValid) {
                borderClass = "border-emerald-500/40 bg-emerald-500/5";
              } else if (isFocused) {
                borderClass = "border-[#2997ff] bg-[#242426]";
              }

              return (
                <div key={idx} className="flex flex-col">
                  <div 
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all ${borderClass}`}
                  >
                    <span className="text-[11px] font-semibold text-[#86868b] w-5 text-right font-mono select-none">
                      {idx + 1}.
                    </span>
                    <input
                      ref={el => { inputRefs.current[idx] = el; }}
                      id={`word-input-${idx}`}
                      type="text"
                      value={val}
                      onFocus={() => setActiveFocusedIndex(idx)}
                      onBlur={() => {
                        setActiveFocusedIndex(null);
                        const nextTouched = [...touchedIndices];
                        nextTouched[idx] = true;
                        setTouchedIndices(nextTouched);
                      }}
                      onChange={(e) => handleInputChange(idx, e.target.value)}
                      onPaste={(e) => handleInputPaste(idx, e)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      placeholder="word"
                      className={`w-full bg-transparent font-mono text-xs outline-none placeholder-[#86868b]/40 ${
                        isWordInvalid ? 'text-rose-200' : isWordValid ? 'text-emerald-300' : 'text-white'
                      }`}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck="false"
                    />

                    {/* Status Icon */}
                    {isWordValid && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" title={t.validWord || "Valid"} />
                    )}
                    {isWordInvalid && (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 animate-pulse" title={t.spellingInvalidWord || "Spelling error"} />
                    )}
                  </div>

                  {/* Inline spelling suggestions for this box */}
                  {isWordInvalid && suggestions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 mt-1 px-1">
                      <span className="text-[10px] text-rose-400 font-sans">
                        {(t as any).suggestionLabel || 'پیشنهاد:'}
                      </span>
                      {suggestions.map((sug, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => applySuggestion(idx, sug)}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-mono transition cursor-pointer border border-rose-500/30"
                          title="Click to apply"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Real-time Misspelled Words Callout */}
          {currentInvalidWords.length > 0 && (
            <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl p-4 mb-5 text-rose-200 text-xs">
              <div className="flex items-center gap-2 font-semibold text-rose-300 mb-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{t.spellingError || "املای کلمه(های) مشخص‌شده اشتباه است:"}</span>
              </div>
              <div className="space-y-1.5 pr-1">
                {currentInvalidWords.map((item) => (
                  <div key={item.idx} className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-white/80 font-mono">
                      # {item.idx + 1}
                    </span>
                    <span className="line-through text-rose-400 font-mono bg-rose-950/40 px-1.5 py-0.5 rounded border border-rose-800/50">
                      {item.word}
                    </span>
                    {item.suggestions.length > 0 && (
                      <div className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span className="text-slate-300">
                          {(t as any).suggestionLabel || 'پیشنهاد:'}
                        </span>
                        {item.suggestions.map((sug, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => applySuggestion(item.idx, sug)}
                            className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-mono border border-emerald-500/30 transition cursor-pointer font-medium"
                          >
                            {sug} ✓
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Form Error Message */}
          {error && currentInvalidWords.length === 0 && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs p-3.5 rounded-2xl mb-6 text-center flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || currentInvalidWords.length > 0}
            className={`w-full py-3.5 rounded-full text-white font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg active:scale-[0.99] ${
              currentInvalidWords.length > 0 
                ? 'bg-rose-600/50 cursor-not-allowed opacity-60' 
                : 'bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-50'
            }`}
          >
            <span>{isSubmitting ? t.verifyingKey : t.restoreTerminal}</span>
            <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
          </button>
        </form>

      </div>
    </div>
  );
}
