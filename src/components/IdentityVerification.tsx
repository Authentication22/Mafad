import React, { useState, useRef } from 'react';
import { 
  ShieldCheck, Upload, User, FileText, Camera, Check, 
  AlertTriangle, Loader2, RefreshCw, CheckCircle, X, ChevronRight, ChevronLeft, MapPin, Phone, Clock
} from 'lucide-react';
import { WalletState } from '../types';
import { useAppLanguage } from '../utils/translations';
import { useTheme } from '../context/ThemeContext';

interface IdentityVerificationProps {
  wallet: WalletState;
  onUpdateWalletState?: (updates: any) => Promise<void>;
}

export default function IdentityVerification({ wallet, onUpdateWalletState }: IdentityVerificationProps) {
  const { t, isRtl, lang } = useAppLanguage();
  const { theme } = useTheme();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Step 1 States
  const [fullName, setFullName] = useState(wallet.kyc_full_name || '');
  const [documentNumber, setDocumentNumber] = useState(wallet.kyc_document_number || '');
  const [phone, setPhone] = useState(wallet.kyc_phone || '');
  const [country, setCountry] = useState(wallet.kyc_country || '');
  const [docType, setDocType] = useState<'Passport' | 'ID Card'>(wallet.kyc_document_type || 'Passport');

  // Step 2 States
  const [docImage, setDocImage] = useState<string | null>(wallet.kyc_document_image || null);
  const [docImageName, setDocImageName] = useState<string>('');
  const [docImageBack, setDocImageBack] = useState<string | null>(wallet.kyc_document_image_back || null);
  const [docImageBackName, setDocImageBackName] = useState<string>('');
  
  // Step 3 States
  const [selfieImage, setSelfieImage] = useState<string | null>(wallet.kyc_selfie_image || null);
  const [selfieImageName, setSelfieImageName] = useState<string>('');

  // Live Camera States
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<'doc' | 'doc_back' | 'selfie' | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fileInputRefDoc = useRef<HTMLInputElement | null>(null);
  const fileInputRefDocBack = useRef<HTMLInputElement | null>(null);
  const fileInputRefSelfie = useRef<HTMLInputElement | null>(null);

  // Helper to compress base64 images for optimal sync with high visual quality
  const compressImage = (base64Str: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        const MAX_SIZE = 1200; // Optimal for high visual definition and reasonable file size
        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          resolve(base64Str);
        }
      };
      img.src = base64Str;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, target: 'doc' | 'doc_back' | 'selfie') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (target === 'doc') {
      setDocImageName(file.name);
    } else if (target === 'doc_back') {
      setDocImageBackName(file.name);
    } else {
      setSelfieImageName(file.name);
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressImage(reader.result);
        if (target === 'doc') {
          setDocImage(compressed);
        } else if (target === 'doc_back') {
          setDocImageBack(compressed);
        } else {
          setSelfieImage(compressed);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, target: 'doc' | 'doc_back' | 'selfie') => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (target === 'doc') {
      setDocImageName(file.name);
    } else if (target === 'doc_back') {
      setDocImageBackName(file.name);
    } else {
      setSelfieImageName(file.name);
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressImage(reader.result);
        if (target === 'doc') {
          setDocImage(compressed);
        } else if (target === 'doc_back') {
          setDocImageBack(compressed);
        } else {
          setSelfieImage(compressed);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // CAMERA CAPTURE FUNCTIONALITY
  const startCamera = async (target: 'doc' | 'doc_back' | 'selfie') => {
    setCameraTarget(target);
    setIsCameraActive(true);
    try {
      const constraints = {
        video: {
          facingMode: target === 'selfie' ? 'user' : 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error("Camera access failed:", err);
      alert(lang === 'en' ? "Camera access denied or unavailable." : lang === 'ps' ? "کیمرې ته لاسرسی رد شو." : "دسترسی به دوربین امکان‌پذیر نیست.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const rawBase64 = canvas.toDataURL('image/jpeg', 0.9);
      const compressed = await compressImage(rawBase64);
      
      if (cameraTarget === 'doc') {
        setDocImage(compressed);
        setDocImageName('camera-capture-doc.jpg');
      } else if (cameraTarget === 'doc_back') {
        setDocImageBack(compressed);
        setDocImageBackName('camera-capture-doc-back.jpg');
      } else if (cameraTarget === 'selfie') {
        setSelfieImage(compressed);
        setSelfieImageName('camera-capture-selfie.jpg');
      }
    }
    stopCamera();
  };

  const handleSubmit = async () => {
    if (!fullName || !documentNumber || !phone || !country || !docImage || !selfieImage || (docType === 'ID Card' && !docImageBack)) {
      alert(lang === 'en' ? "Please complete all steps and upload all required documents." : lang === 'ps' ? "مهرباني وکړئ ټول ګامونه بشپړ کړئ او اړین اسناد واستوئ." : "لطفاً تمامی مراحل را تکمیل نموده و مدارک مورد نیاز را بارگذاری فرمایید.");
      return;
    }

    setLoading(true);
    try {
      if (onUpdateWalletState) {
        await onUpdateWalletState({
          kyc_status: 'pending',
          kyc_full_name: fullName,
          kyc_document_number: documentNumber,
          kyc_phone: phone,
          kyc_country: country,
          kyc_document_type: docType,
          kyc_document_image: docImage,
          kyc_document_image_back: docType === 'ID Card' ? docImageBack : null,
          kyc_selfie_image: selfieImage,
          kyc_submitted_at: new Date().toISOString()
        });
      }
      setIsFormOpen(false);
    } catch (err) {
      console.error(err);
      alert(lang === 'en' ? "Submission failed. Please try again." : lang === 'ps' ? "استول ناکام شول. مهرباني وکړئ بیا هڅه وکړئ." : "خطا در ثبت مدارک. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const status = wallet.kyc_status || 'none';

  return (
    <div 
      className={`w-full rounded-2xl overflow-hidden mt-4 border transition-colors shadow-none ${
        theme === 'light' ? 'bg-white border-[#e5e5ea] text-[#1d1d1f]' : 'bg-[#161617] border-[#222224] text-white'
      }`} 
      id="identity-verification-component" 
      dir={isRtl ? "rtl" : "ltr"}
    >
      {/* HEADER BANNER */}
      <div className={`p-4 border-b flex justify-between items-center text-sm shadow-none ${
        theme === 'light' ? 'bg-slate-50 border-[#e5e5ea]' : 'bg-[#1e1e20]/60 border-[#222224]'
      }`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#2997ff]" />
          <span className={`font-medium uppercase tracking-wider text-xs ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
            {t.kycTitle}
          </span>
        </div>
        
        {/* Status Badges */}
        {status === 'none' && (
          <span className="text-[10px] bg-red-500/10 text-red-400 px-2.5 py-0.5 rounded-full font-medium border border-red-500/20 uppercase">
            {t.kycUnverified}
          </span>
        )}
        {status === 'pending' && (
          <span className="text-[10px] bg-blue-500/10 text-[#2997ff] px-2.5 py-0.5 rounded-full font-medium border border-blue-500/20 uppercase animate-pulse">
            {t.kycPending}
          </span>
        )}
        {status === 'verified' && (
          <span className="text-[10px] bg-[#0071e3]/10 text-[#0071e3] dark:text-[#2997ff] px-2 py-0.5 rounded font-medium border border-[#0071e3]/20 uppercase flex items-center gap-1">
            <Check className="w-3 h-3" /> {t.kycVerified}
          </span>
        )}
        {status === 'rejected' && (
          <span className="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded font-medium border border-red-500/10 uppercase">
            {t.kycRejected}
          </span>
        )}
      </div>

      {/* BODY STATUS DISPLAY */}
      <div className="p-5 space-y-4">
        {status === 'none' && !isFormOpen && (
          <div className="space-y-4">
            <p className={`text-xs leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
              {t.kycDesc}
            </p>
            <button
              onClick={() => {
                setStep(1);
                setIsFormOpen(true);
              }}
              className="w-full py-2.5 px-4 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-none"
            >
              {t.kycVerifyBtn}
              <ChevronRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
        )}

        {status === 'pending' && (
          <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center animate-pulse shadow-none">
              <Clock className="w-6 h-6 text-[#2997ff]" />
            </div>
            <div className="space-y-1">
              <h4 className={`text-sm font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.kycReviewTitle}</h4>
              <p className={`text-xs max-w-sm mx-auto leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                {t.kycReviewDesc}
              </p>
            </div>
            
            {/* Visual breakdown of submitted data */}
            <div className={`rounded-xl p-3.5 text-left w-full max-w-sm space-y-2 text-xs border shadow-none ${
              theme === 'light' ? 'bg-slate-50 border-[#e5e5ea] text-[#1d1d1f]' : 'bg-[#1e1e20] border-[#2d2d30] text-slate-200'
            }`} dir={isRtl ? "rtl" : "ltr"}>
              <div className="flex justify-between">
                <span className="text-slate-500">{t.kycFullName}:</span>
                <span className={`font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{wallet.kyc_full_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t.kycDocType}:</span>
                <span className={`font-medium ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>
                  {wallet.kyc_document_type === 'ID Card' ? t.kycIdCard : t.kycPassport}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{t.kycDocNumber}:</span>
                <span className={`font-mono ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-slate-200'}`}>{wallet.kyc_document_number}</span>
              </div>
            </div>
          </div>
        )}

        {status === 'verified' && (
          <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#0071e3]/10 flex items-center justify-center shadow-none">
              <CheckCircle className="w-6 h-6 text-[#0071e3] dark:text-[#2997ff]" />
            </div>
            <div className="space-y-1">
              <h4 className={`text-sm font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.kycVerified}</h4>
              <p className={`text-xs max-w-sm mx-auto leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                {lang === 'en' 
                  ? "Your identity has been verified."
                  : lang === 'ps'
                  ? "ستاسو هویت تایید شو."
                  : "هویت شما با موفقیت تایید شد."}
              </p>
            </div>
          </div>
        )}

        {status === 'rejected' && !isFormOpen && (
          <div className="space-y-4">
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3.5 flex gap-3 items-start shadow-none">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs text-red-200 font-semibold block">{t.kycRejected}</span>
                <p className="text-[11px] text-red-300/80 mt-1 leading-relaxed">
                  {wallet.kyc_rejection_reason || (lang === 'en' ? "Please upload clear photographs." : lang === 'ps' ? "مهرباني وکړئ روښانه انځورونه واستوئ." : "لطفاً تصاویر واضح‌تری بارگذاری نمایید.")}
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setStep(1);
                setIsFormOpen(true);
              }}
              className="w-full py-2.5 px-4 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-none"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t.kycVerifyBtn}
            </button>
          </div>
        )}

        {/* STEP-BY-STEP WORKFLOW CONTAINER */}
        {isFormOpen && (
          <div 
            className={`fixed inset-0 z-[100] overflow-y-auto flex flex-col animate-fade-in pb-12 transition-colors shadow-none ${
              theme === 'light' ? 'bg-[#f5f5f7] text-[#1d1d1f]' : 'bg-[#0c0c0d] text-[#f5f5f7]'
            }`} 
            dir={isRtl ? "rtl" : "ltr"}
          >
            {/* Full Screen Header - Top of the page */}
            <div className={`border-b backdrop-blur-md sticky top-0 z-30 transition-colors shadow-none ${
              theme === 'light' ? 'bg-white/95 border-[#e5e5ea] text-[#1d1d1f]' : 'bg-[#111112]/90 border-[#222224] text-white'
            }`}>
              <div className="max-w-2xl mx-auto w-full px-4 h-16 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#0071e3]/10 text-[#2997ff] flex items-center justify-center shadow-none">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-semibold tracking-wide ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>{t.kycTitle}</h2>
                    <p className={`text-[10px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>{t.hardwareAuth}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsFormOpen(false)}
                  className={`p-2 rounded-xl border transition cursor-pointer shadow-none ${
                    theme === 'light' 
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700 hover:text-black' 
                      : 'bg-[#1e1e20] hover:bg-[#28282b] border-[#2d2d30] text-slate-400 hover:text-white'
                  }`}
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Main content viewport */}
            <div className="flex-1 max-w-2xl mx-auto w-full px-4 pt-6 space-y-6">
              {/* Stepper Progress Indicator */}
              <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors shadow-none ${
                theme === 'light' ? 'bg-white border-[#e5e5ea] text-[#1d1d1f]' : 'bg-[#161617] border-[#222224] text-white'
              }`}>
                <span className={`text-xs font-semibold ${theme === 'light' ? 'text-[#1d1d1f]' : 'text-white'}`}>
                  {step === 1 ? t.kycStep1 : step === 2 ? t.kycStep2 : t.kycStep3}
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <div 
                      key={s} 
                      className={`h-2 rounded-full transition-all duration-300 shadow-none ${
                        step === s ? 'w-10 bg-[#0071e3]' : theme === 'light' ? 'w-4 bg-slate-200' : 'w-4 bg-[#2d2d30]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Step Forms Container Card */}
              <div className={`border rounded-2xl p-6 space-y-6 transition-colors shadow-none ${
                theme === 'light' ? 'bg-white border-[#e5e5ea] text-[#1d1d1f]' : 'bg-[#161617] border-[#222224] text-white'
              }`}>
                {/* STEP 1: PERSONAL DETAILS */}
            {step === 1 && (
              <div className="space-y-4 animate-fade-in">
                <div className="space-y-1">
                  <h4 className="text-xs text-[#2997ff] font-medium uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    {t.kycStep1}
                  </h4>
                  <p className="text-[11px] text-slate-500">{t.kycFullName}</p>
                </div>

                 <div className="space-y-3 text-xs">
                  {/* Full Name */}
                  <div className="space-y-1">
                    <label className={`block font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-400'}`}>{t.kycFullName}</label>
                    <input
                      type="text"
                      placeholder={lang === 'en' ? "e.g. John Doe" : lang === 'ps' ? "مثلاً محمد امین" : "مثلاً محمد امین"}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value.replace(/[^a-zA-Z\s\u0600-\u06FF]/g, ''))}
                      className={`w-full rounded-xl p-2.5 focus:outline-none focus:ring-1 focus:ring-[#0071e3] transition-colors shadow-none ${
                        theme === 'light' 
                          ? 'bg-slate-50 border border-[#e5e5ea] text-[#1d1d1f] placeholder-slate-400' 
                          : 'bg-[#1e1e20] border border-[#2d2d30] text-slate-200 placeholder-slate-600'
                      }`}
                    />
                  </div>

                  {/* Document Type Selector */}
                  <div className="space-y-1">
                    <label className={`block font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-400'}`}>{t.kycDocType}</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDocType('Passport')}
                        className={`py-2 px-3 rounded-xl border text-center transition-all cursor-pointer shadow-none ${
                          docType === 'Passport' 
                            ? 'bg-[#0071e3]/10 border-[#0071e3]/40 text-[#0071e3]' 
                            : theme === 'light' ? 'bg-slate-50 border-[#e5e5ea] text-slate-600 hover:text-black hover:bg-slate-100' : 'bg-[#1e1e20] border-[#2d2d30] text-slate-400 hover:text-white'
                        }`}
                      >
                        {t.kycPassport}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocType('ID Card')}
                        className={`py-2 px-3 rounded-xl border text-center transition-all cursor-pointer shadow-none ${
                          docType === 'ID Card' 
                            ? 'bg-[#0071e3]/10 border-[#0071e3]/40 text-[#0071e3]' 
                            : theme === 'light' ? 'bg-slate-50 border-[#e5e5ea] text-slate-600 hover:text-black hover:bg-slate-100' : 'bg-[#1e1e20] border-[#2d2d30] text-slate-400 hover:text-white'
                        }`}
                      >
                        {t.kycIdCard}
                      </button>
                    </div>
                  </div>

                  {/* Document/ID Number */}
                  <div className="space-y-1">
                    <label className={`block font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-400'}`}>{t.kycDocNumber}</label>
                    <input
                      type="text"
                      placeholder={docType === 'Passport' ? 'A1234567' : '123-456-789'}
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      className={`w-full rounded-xl p-2.5 focus:outline-none focus:ring-1 focus:ring-[#0071e3] transition-colors shadow-none ${
                        theme === 'light' 
                          ? 'bg-slate-50 border border-[#e5e5ea] text-[#1d1d1f] placeholder-slate-400' 
                          : 'bg-[#1e1e20] border border-[#2d2d30] text-slate-200 placeholder-slate-600'
                      }`}
                    />
                  </div>

                  {/* Phone Number */}
                  <div className="space-y-1">
                    <label className={`block font-medium flex items-center gap-1 ${theme === 'light' ? 'text-slate-700' : 'text-slate-400'}`}>
                      <Phone className="w-3 h-3 text-slate-500" /> {t.kycPhone}
                    </label>
                    <input
                      type="tel"
                      placeholder="0799000000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 15))}
                      className={`w-full rounded-xl p-2.5 focus:outline-none focus:ring-1 focus:ring-[#0071e3] transition-colors shadow-none ${
                        theme === 'light' 
                          ? 'bg-slate-50 border border-[#e5e5ea] text-[#1d1d1f] placeholder-slate-400' 
                          : 'bg-[#1e1e20] border border-[#2d2d30] text-slate-200 placeholder-slate-600'
                      }`}
                    />
                  </div>

                  {/* Country of Residence */}
                  <div className="space-y-1">
                    <label className={`block font-medium flex items-center gap-1 ${theme === 'light' ? 'text-slate-700' : 'text-slate-400'}`}>
                      <MapPin className="w-3 h-3 text-slate-500" /> {t.kycCountry}
                    </label>
                    <input
                      type="text"
                      placeholder={lang === 'en' ? "e.g. Afghanistan, UAE, UK" : lang === 'ps' ? "مثلاً افغانستان" : "مثلاً افغانستان"}
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className={`w-full rounded-xl p-2.5 focus:outline-none focus:ring-1 focus:ring-[#0071e3] transition-colors shadow-none ${
                        theme === 'light' 
                          ? 'bg-slate-50 border border-[#e5e5ea] text-[#1d1d1f] placeholder-slate-400' 
                          : 'bg-[#1e1e20] border border-[#2d2d30] text-slate-200 placeholder-slate-600'
                      }`}
                    />
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => setIsFormOpen(false)}
                    disabled={loading}
                    className={`flex-1 py-2.5 rounded-xl text-xs transition font-medium disabled:opacity-50 cursor-pointer shadow-none ${
                      theme === 'light' 
                        ? 'border border-[#e5e5ea] text-slate-600 hover:text-black hover:bg-slate-100' 
                        : 'border border-[#2d2d30] text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.cancel}
                  </button>
                  <button
                    onClick={async () => {
                      if (!fullName || !documentNumber || !phone || !country) {
                        alert(lang === 'en' ? "Please fill in all details before proceeding." : lang === 'ps' ? "مهرباني وکړئ مخکې له تګ ټول معلومات ولیکئ." : "لطفاً پیش از ادامه تمامی فیلدها را تکمیل فرمایید.");
                        return;
                      }
                      setLoading(true);
                      try {
                        if (onUpdateWalletState) {
                          await onUpdateWalletState({
                            kyc_full_name: fullName,
                            kyc_document_number: documentNumber,
                            kyc_phone: phone,
                            kyc_country: country,
                            kyc_document_type: docType,
                          });
                        }
                        setStep(2);
                      } catch (err) {
                        console.error("Failed to save step 1 info:", err);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    disabled={loading}
                    className="flex-1 py-2.5 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-xl flex items-center justify-center gap-1 transition-all disabled:opacity-50 shadow-none cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        {t.kycNext}
                        <ChevronRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: DOCUMENT UPLOAD */}
            {step === 2 && (
              <div className="space-y-4 animate-fade-in">
                <div className="space-y-1">
                  <h4 className="text-xs text-[#2997ff] font-medium uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    {t.kycStep2}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {docType === 'ID Card' 
                      ? (lang === 'en' ? 'Provide clear photos of BOTH Front and Back of your ID Card.' : lang === 'ps' ? 'د خپلې تذکرې یا کارت د مخ او شا دواړه روښانه انځورونه واستوئ.' : 'تصویر واضح و باکیفیت رو و پشت کارت شناسایی خود را ارسال فرمایید.')
                      : (lang === 'en' ? 'Provide a clear photo of your original Passport.' : lang === 'ps' ? 'د خپل اصلي پاسپورت روښانه انځور واستوئ.' : 'تصویر واضح و خوانا از پاسپورت اصلی خود بارگذاری کنید.')}
                  </p>
                </div>

                <div className={docType === 'ID Card' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
                  {/* FRONT SIDE */}
                  <div className="space-y-2">
                    <p className={`text-[11px] font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{t.kycUploadDoc}</p>
                    <div
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, 'doc')}
                      onClick={() => fileInputRefDoc.current?.click()}
                      className={`border-2 border-dashed transition-all rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer space-y-2 group min-h-[160px] shadow-none ${
                        theme === 'light' 
                          ? 'border-slate-300 bg-slate-50/70 hover:border-[#0071e3]/50' 
                          : 'border-[#2d2d30] bg-[#1e1e20]/40 hover:border-[#2997ff]/50'
                      }`}
                    >
                      <input 
                        type="file" 
                        ref={fileInputRefDoc} 
                        onChange={(e) => handleFileChange(e, 'doc')} 
                        accept="image/*" 
                        className="hidden" 
                      />
                      
                      {docImage ? (
                        <div className="space-y-3 w-full" onClick={(e) => e.stopPropagation()}>
                          <img 
                            src={docImage} 
                            alt="Front Preview" 
                            className={`max-h-40 mx-auto rounded-lg object-cover border shadow-none ${
                              theme === 'light' ? 'border-slate-200' : 'border-[#2d2d30]'
                            }`} 
                          />
                          <div className="flex items-center justify-center gap-2">
                            <span className="text-[10px] text-[#0071e3] dark:text-[#2997ff] font-medium flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> {t.success}
                            </span>
                            <button
                              onClick={() => {
                                setDocImage(null);
                                setDocImageName('');
                              }}
                              className="p-1 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-[10px] cursor-pointer shadow-none"
                            >
                              {lang === 'en' ? 'Remove' : lang === 'ps' ? 'لرې کول' : 'حذف'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="w-10 h-10 rounded-full bg-[#0071e3]/10 text-[#2997ff] flex items-center justify-center group-hover:scale-105 transition-all shadow-none">
                            <Upload className="w-5 h-5" />
                          </div>
                          <p className={`text-xs font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{t.uploadFromDevice}</p>
                        </>
                      )}
                    </div>

                    {!docImage && (
                      <button
                        onClick={() => startCamera('doc')}
                        className={`w-full py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-none ${
                          theme === 'light' 
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200' 
                            : 'bg-[#222224] hover:bg-[#2d2d30] text-slate-300'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5 text-[#2997ff]" />
                        {t.takePhoto}
                      </button>
                    )}
                  </div>

                  {/* BACK SIDE (ID CARD) */}
                  {docType === 'ID Card' && (
                    <div className="space-y-2">
                      <p className={`text-[11px] font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{t.kycUploadBack}</p>
                      <div
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, 'doc_back')}
                        onClick={() => fileInputRefDocBack.current?.click()}
                        className={`border-2 border-dashed transition-all rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer space-y-2 group min-h-[160px] shadow-none ${
                          theme === 'light' 
                            ? 'border-slate-300 bg-slate-50/70 hover:border-[#0071e3]/50' 
                            : 'border-[#2d2d30] bg-[#1e1e20]/40 hover:border-[#2997ff]/50'
                        }`}
                      >
                        <input 
                          type="file" 
                          ref={fileInputRefDocBack} 
                          onChange={(e) => handleFileChange(e, 'doc_back')} 
                          accept="image/*" 
                          className="hidden" 
                        />
                        
                        {docImageBack ? (
                          <div className="space-y-3 w-full" onClick={(e) => e.stopPropagation()}>
                            <img 
                              src={docImageBack} 
                              alt="Back Preview" 
                              className={`max-h-40 mx-auto rounded-lg object-cover border shadow-none ${
                                theme === 'light' ? 'border-slate-200' : 'border-[#2d2d30]'
                              }`} 
                            />
                            <div className="flex items-center justify-center gap-2">
                              <span className="text-[10px] text-[#0071e3] dark:text-[#2997ff] font-medium flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> {t.success}
                              </span>
                              <button
                                onClick={() => {
                                  setDocImageBack(null);
                                  setDocImageBackName('');
                               }}
                                className="p-1 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-[10px] cursor-pointer shadow-none"
                              >
                                {lang === 'en' ? 'Remove' : lang === 'ps' ? 'لرې کول' : 'حذف'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="w-10 h-10 rounded-full bg-[#0071e3]/10 text-[#2997ff] flex items-center justify-center group-hover:scale-105 transition-all shadow-none">
                              <Upload className="w-5 h-5" />
                            </div>
                            <p className={`text-xs font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{t.uploadFromDevice}</p>
                          </>
                        )}
                      </div>

                      {!docImageBack && (
                        <button
                          onClick={() => startCamera('doc_back')}
                          className={`w-full py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-none ${
                            theme === 'light' 
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200' 
                              : 'bg-[#222224] hover:bg-[#2d2d30] text-slate-300'
                          }`}
                        >
                          <Camera className="w-3.5 h-3.5 text-[#2997ff]" />
                          {t.takePhoto}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => setStep(1)}
                    disabled={loading}
                    className={`flex-1 py-2.5 rounded-xl text-xs transition font-medium flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer shadow-none ${
                      theme === 'light' 
                        ? 'border border-[#e5e5ea] text-slate-600 hover:text-black hover:bg-slate-100' 
                        : 'border border-[#2d2d30] text-slate-400 hover:text-white'
                    }`}
                  >
                    <ChevronLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                    {t.kycBack}
                  </button>
                  <button
                    onClick={async () => {
                      if (!docImage) {
                        alert(lang === 'en' ? "Please upload or capture your document photo first." : lang === 'ps' ? "مهرباني وکړئ د سند انځور واستوئ." : "لطفاً تصویر مدرک را بارگذاری نمایید.");
                        return;
                      }
                      if (docType === 'ID Card' && !docImageBack) {
                        alert(lang === 'en' ? "Please upload or capture the Back photo of your ID Card." : lang === 'ps' ? "مهرباني وکړئ د تذکرې شا انځور هم واستوئ." : "لطفاً تصویر پشت مدرک شناسایی را نیز بارگذاری کنید.");
                        return;
                      }
                      setLoading(true);
                      try {
                        if (onUpdateWalletState) {
                          await onUpdateWalletState({
                            kyc_document_image: docImage,
                            kyc_document_image_back: docType === 'ID Card' ? docImageBack : null,
                          });
                        }
                        setStep(3);
                      } catch (err) {
                        console.error("Failed to save step 2 info:", err);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    disabled={loading}
                    className="flex-1 py-2.5 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-xl flex items-center justify-center gap-1 transition-all disabled:opacity-50 shadow-none cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        {t.kycNext}
                        <ChevronRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: SELFIE WITH DOCUMENT */}
            {step === 3 && (
              <div className="space-y-4 animate-fade-in">
                <div className="space-y-1">
                  <h4 className="text-xs text-[#2997ff] font-medium uppercase tracking-wider flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    {t.kycStep3}
                  </h4>
                  <p className="text-[11px] text-slate-500">{t.kycUploadSelfie}</p>
                </div>

                <div className="space-y-3">
                  <div
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, 'selfie')}
                    onClick={() => fileInputRefSelfie.current?.click()}
                    className={`border-2 border-dashed transition-all rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer space-y-2 group shadow-none ${
                      theme === 'light' 
                        ? 'border-slate-300 bg-slate-50/70 hover:border-[#0071e3]/50' 
                        : 'border-[#2d2d30] bg-[#1e1e20]/40 hover:border-[#2997ff]/50'
                    }`}
                  >
                    <input 
                      type="file" 
                      ref={fileInputRefSelfie} 
                      onChange={(e) => handleFileChange(e, 'selfie')} 
                      accept="image/*" 
                      className="hidden" 
                    />
                    
                    {selfieImage ? (
                      <div className="space-y-3 w-full" onClick={(e) => e.stopPropagation()}>
                        <img 
                          src={selfieImage} 
                          alt="Selfie Preview" 
                          className={`max-h-40 mx-auto rounded-lg object-cover border shadow-none ${
                            theme === 'light' ? 'border-slate-200' : 'border-[#2d2d30]'
                          }`} 
                        />
                        <div className="flex items-center justify-center gap-2">
                          <span className="text-[10px] text-[#0071e3] dark:text-[#2997ff] font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> {t.success}
                          </span>
                          <button
                            onClick={() => {
                              setSelfieImage(null);
                              setSelfieImageName('');
                            }}
                            className="p-1 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-[10px] cursor-pointer shadow-none"
                          >
                            {lang === 'en' ? 'Remove' : lang === 'ps' ? 'لرې کول' : 'حذف'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-[#0071e3]/10 text-[#2997ff] flex items-center justify-center group-hover:scale-105 transition-all shadow-none">
                          <Camera className="w-5 h-5" />
                        </div>
                        <p className={`text-xs font-medium ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{t.uploadFromDevice}</p>
                      </>
                    )}
                  </div>

                  {!selfieImage && (
                    <button
                      onClick={() => startCamera('selfie')}
                      className={`w-full py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-none ${
                        theme === 'light' 
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200' 
                          : 'bg-[#222224] hover:bg-[#2d2d30] text-slate-300'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5 text-[#2997ff]" />
                      {t.takePhoto}
                    </button>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => setStep(2)}
                    disabled={loading}
                    className={`flex-1 py-2.5 rounded-xl text-xs transition font-medium flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer shadow-none ${
                      theme === 'light' 
                        ? 'border border-[#e5e5ea] text-slate-600 hover:text-black hover:bg-slate-100' 
                        : 'border border-[#2d2d30] text-slate-400 hover:text-white'
                    }`}
                  >
                    <ChevronLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                    {t.kycBack}
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={loading || !selfieImage}
                    className="flex-1 py-2.5 bg-[#0071e3] hover:bg-[#0077ed] disabled:bg-slate-700 disabled:text-slate-400 text-white font-medium text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-none"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        {t.kycSubmit}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

              </div>
            </div>
          </div>
        )}
      </div>

      {/* FULLSCREEN DEVICE CAMERA MODAL */}
      {isCameraActive && (
        <div className="fixed inset-0 bg-black z-[9999] flex flex-col justify-between p-4 md:p-8 animate-fade-in" id="fullscreen-camera-modal" dir={isRtl ? "rtl" : "ltr"}>
          {/* Header bar */}
          <div className="flex justify-between items-center bg-black/60 backdrop-blur-md p-3 rounded-2xl border border-[#2d2d30] max-w-2xl mx-auto w-full">
            <div className="flex items-center gap-2.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
              <div>
                <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                  {t.takePhoto}
                </h3>
              </div>
            </div>
            <button 
              onClick={stopCamera}
              className="p-1.5 rounded-xl bg-[#222224] hover:bg-[#2d2d30] text-slate-400 hover:text-white transition cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Camera Viewport and HUD Overlay */}
          <div className="relative flex-1 my-4 rounded-3xl overflow-hidden bg-[#111112] border-2 border-[#2d2d30] max-w-2xl mx-auto w-full flex items-center justify-center">
            <video 
              ref={videoRef} 
              className="w-full h-full object-cover" 
              playsInline 
              muted 
            />
          </div>

          {/* Controls Bar */}
          <div className="bg-black/60 backdrop-blur-md p-4 rounded-2xl border border-[#2d2d30] max-w-2xl mx-auto w-full flex justify-between items-center">
            <button 
              onClick={stopCamera}
              className="px-4 py-2 border border-[#2d2d30] hover:bg-[#2d2d30] text-xs font-semibold text-slate-300 hover:text-white rounded-xl transition cursor-pointer"
            >
              {t.cancel}
            </button>
            
            <button 
              onClick={capturePhoto}
              className="w-14 h-14 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white hover:scale-105 active:scale-95 flex items-center justify-center shadow-none transition cursor-pointer border-4 border-black/80"
              title="Capture"
            >
              <Camera className="w-6 h-6 text-white" />
            </button>
            
            <div className="w-16" />
          </div>
        </div>
      )}
    </div>
  );
}
