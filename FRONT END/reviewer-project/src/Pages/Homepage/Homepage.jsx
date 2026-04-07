import React, { useEffect, useState } from 'react';
import { 
  Brain, 
  Layers, 
  Pencil, 
  ArrowRight, 
  User, 
  Lock, 
  Mail, 
  CheckCircle2, 
  Sparkles,
  Home,
  LogOut,
  Medal,
  Loader2,
  X
} from 'lucide-react';

// --- Reusable UI Components for the "Cartoonish / Neo-Brutalist" Style ---

const BrutalCard = ({ children, className = "", bgColor = "bg-white" }) => (
  <div className={`border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] ${bgColor} ${className}`}>
    {children}
  </div>
);

const BrutalButton = ({ children, onClick, className = "", bgColor = "bg-yellow-400", type = "button", disabled }) => (
  <button 
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`flex justify-center items-center border-4 border-black rounded-xl font-bold px-6 py-3 transition-all duration-150 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-[2px] active:translate-y-[1px] active:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] ${bgColor} ${className} ${disabled ? 'opacity-70 cursor-not-allowed hover:translate-y-0' : ''}`}
  >
    {children}
  </button>
);

const BrutalInput = ({ icon: Icon, type = "text", placeholder, name, value, onChange, required }) => (
  <div className="relative">
    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
      <Icon className="h-5 w-5 text-gray-700" />
    </div>
    <input 
      type={type} 
      name={name}
      value={value}
      onChange={onChange}
      required={required}
      placeholder={placeholder}
      className="w-full pl-12 pr-4 py-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
    />
  </div>
);

// --- Google Icon Component ---
const GoogleIcon = () => (
  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
    <path fill="#EA4335" d="M5.266 9.765A7.077 7.077 0 0112 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.27 0 3.198 2.698 1.24 6.65l4.026 3.115z"/>
    <path fill="#34A853" d="M16.04 18.013c-1.09.703-2.474 1.078-4.04 1.078a7.077 7.077 0 01-6.723-4.823l-4.04 3.067A11.965 11.965 0 0012 24c2.933 0 5.735-1.043 7.834-3l-3.793-2.987z"/>
    <path fill="#4A90E2" d="M19.834 21c2.195-2.048 3.62-5.096 3.62-9 0-.71-.109-1.473-.272-2.182H12v4.637h6.436c-.317 1.559-1.17 2.766-2.395 3.558L19.834 21z"/>
    <path fill="#FBBC05" d="M5.277 14.268A7.12 7.12 0 014.909 12c0-.782.125-1.533.357-2.235L1.24 6.65A11.934 11.934 0 000 12c0 1.92.445 3.73 1.237 5.335l4.04-3.067z"/>
  </svg>
);

// --- Custom Logo Component ---
const AppLogo = ({ imgSrc, className = "w-10 h-10", iconSize = "w-6 h-6", smallIconSize = "w-3.5 h-3.5" }) => (
  <div className={`relative ${className} bg-yellow-400 border-4 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center overflow-hidden`}>
    {imgSrc ? (
      <img src={imgSrc} alt="Logo" className="w-full h-full object-cover" />
    ) : (
      <>
        <Medal className={`${iconSize} text-black absolute -mt-1`} strokeWidth={2.5} />
        <Brain className={`${smallIconSize} text-pink-600 absolute mt-2`} strokeWidth={3} />
      </>
    )}
  </div>
);

// --- Main Application ---

export default function App() {
  const API_ORIGIN = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
  // SET YOUR LOGO URL HERE (e.g., '/images/my-logo.png'). Leave as null to use icons.
  const userCustomLogoUrl = null; 

  const [authModal, setAuthModal] = useState({ isOpen: false, type: 'login' }); // type: 'login' | 'signup'

  const openAuthModal = (type) => setAuthModal({ isOpen: true, type });
  const closeAuthModal = () => setAuthModal(prev => ({ ...prev, isOpen: false }));

  // Helper for animated smooth scrolling and routing
  const scrollToSection = (sectionId) => {
    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // --- Modal View ---
  const AuthModal = () => {
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [authError, setAuthError] = useState('');
    const [authMode, setAuthMode] = useState('auth');
    const [forgotStep, setForgotStep] = useState('email');
    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotStatus, setForgotStatus] = useState('');
    const [forgotForm, setForgotForm] = useState({
      email: '',
      code: '',
      password: '',
      password_confirmation: '',
    });

    useEffect(() => {
      if (!authModal.isOpen) {
        setAuthMode('auth');
        setForgotStep('email');
        setForgotStatus('');
        setForgotLoading(false);
        setAuthError('');
        return;
      }

      setAuthMode('auth');
      setForgotStep('email');
      setForgotStatus('');
      setForgotLoading(false);
      setAuthError('');
    }, [authModal.isOpen, authModal.type]);
    
    if (!authModal.isOpen) return null;
    
    const type = authModal.type;

    const openForgotPassword = () => {
      setAuthMode('forgot');
      setForgotStep('email');
      setForgotStatus('');
      setAuthError('');
      setForgotForm({
        email: formData.email || '',
        code: '',
        password: '',
        password_confirmation: '',
      });
    };

    const backToAuth = () => {
      setAuthMode('auth');
      setForgotStep('email');
      setForgotStatus('');
    };

    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      setIsLoading(true);
      setAuthError('');

      // --- LARAVEL API PREPARATION ---
      const endpoint = type === 'login' ? '/api/login' : '/api/register';
      
      console.log(`[API Mock] Sending data to Laravel endpoint: ${endpoint}`);
      console.log('Payload:', formData);

      try {
        // Mocking network delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // --- ACTUAL IMPLEMENTATION (Uncomment when Laravel API is ready) ---
        
        const response = await fetch(`${API_ORIGIN}${endpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(formData)
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Something went wrong');
        
        // Save auth token (e.g., localStorage or Context API)
        localStorage.setItem('auth_token', data.token);
        
        window.location.href = '/dashboard'; // Redirect to dashboard or main app area
        

        // On success, close modal
        closeAuthModal();
      } catch (error) {
        console.error("API Error:", error);
        setAuthError(error.message || 'Something went wrong. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    const sendResetCode = async () => {
      const email = forgotForm.email.trim();
      if (!email) {
        setAuthError('Enter your account email first.');
        return;
      }

      setForgotLoading(true);
      setAuthError('');
      setForgotStatus('');

      try {
        const response = await fetch(`${API_ORIGIN}/api/password/forgot/send-code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ email })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Unable to send code.');

        setForgotStatus(data.message || 'Code sent. Check your email.');
        setForgotStep('code');
      } catch (error) {
        setAuthError(error.message || 'Unable to send code.');
      } finally {
        setForgotLoading(false);
      }
    };

    const verifyResetCode = async () => {
      const email = forgotForm.email.trim();
      const code = forgotForm.code.trim();
      if (!email || code.length !== 6) {
        setAuthError('Enter your email and the 6-digit code.');
        return;
      }

      setForgotLoading(true);
      setAuthError('');
      setForgotStatus('');

      try {
        const response = await fetch(`${API_ORIGIN}/api/password/forgot/verify-code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ email, code })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Invalid code.');

        setForgotStatus('Code verified. Create your new password.');
        setForgotStep('reset');
      } catch (error) {
        setAuthError(error.message || 'Invalid code.');
      } finally {
        setForgotLoading(false);
      }
    };

    const resetPassword = async () => {
      const payload = {
        email: forgotForm.email.trim(),
        code: forgotForm.code.trim(),
        password: forgotForm.password,
        password_confirmation: forgotForm.password_confirmation,
      };

      if (!payload.email || payload.code.length !== 6 || !payload.password) {
        setAuthError('Complete all reset fields.');
        return;
      }

      setForgotLoading(true);
      setAuthError('');
      setForgotStatus('');

      try {
        const response = await fetch(`${API_ORIGIN}/api/password/forgot/reset`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Password reset failed.');

        setForgotStatus(data.message || 'Password reset successful.');
        setFormData((prev) => ({ ...prev, email: payload.email, password: '' }));
        setAuthModal({ isOpen: true, type: 'login' });
        setAuthMode('auth');
      } catch (error) {
        setAuthError(error.message || 'Password reset failed.');
      } finally {
        setForgotLoading(false);
      }
    };

    const handleGoogleLogin = () => {
      window.location.href = `${API_ORIGIN}/api/auth/google/redirect`;
    };

    return (
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 overflow-y-auto"
        onClick={closeAuthModal} // Close when clicking backdrop
      >
        <div 
          className="relative w-full max-w-md my-8 animate-in fade-in zoom-in duration-200" 
          onClick={e => e.stopPropagation()} // Prevent clicks inside modal from closing it
        >
          {/* Close Button */}
          <button 
            onClick={closeAuthModal}
            className="absolute -top-4 -right-4 w-10 h-10 bg-white border-4 border-black rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center z-20 hover:scale-110 hover:bg-pink-300 transition-all"
          >
            <X className="w-5 h-5" strokeWidth={3} />
          </button>

          {/* Decorative background blocks for Auth */}
          <div className="absolute -top-6 -left-6 w-24 h-24 bg-yellow-400 border-4 border-black rounded-xl rotate-12 -z-10"></div>
          <div className="absolute -bottom-6 -right-6 w-32 h-32 bg-teal-400 border-4 border-black rounded-full -z-10"></div>

          <BrutalCard bgColor="bg-white" className="p-8 relative z-10">
            <div className="text-center mb-8">
              <h2 className="text-4xl font-black mb-2">
                {authMode === 'forgot' ? 'Reset Password' : (type === 'login' ? 'Welcome Back!' : 'Join the Fun!')}
              </h2>
              <p className="font-medium text-gray-600">
                {authMode === 'forgot'
                  ? 'Recover access in 3 quick steps: email, 6-digit code, new password.'
                  : (type === 'login' ? "Let's get back to learning." : "Create your account to start making flashcards.")}
              </p>
            </div>

            {authMode === 'auth' ? (
            <form className="space-y-6" onSubmit={handleSubmit}>
              {type === 'signup' && (
                <BrutalInput 
                  icon={User} 
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Full Name" 
                  required
                />
              )}
              <BrutalInput 
                icon={Mail} 
                type="email" 
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Email Address" 
                required
              />
              <BrutalInput 
                icon={Lock} 
                type="password" 
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Password" 
                required
              />

              {type === 'login' && (
                <div className="-mt-2 text-right">
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="font-black text-sm text-pink-600 hover:text-teal-600 underline decoration-4 underline-offset-4 transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {type === 'signup' && (
                <BrutalInput 
                  icon={Lock} 
                  type="password" 
                  name="password_confirmation"
                  value={formData.password_confirmation}
                onChange={handleInputChange}
                placeholder="Confirm Password" 
                required
              />
              )}

              <BrutalButton type="submit" disabled={isLoading} className="w-full text-xl flex justify-center items-center" bgColor="bg-pink-400">
                {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : (type === 'login' ? 'Log In' : 'Sign Up')}
              </BrutalButton>

              {authError && (
                <div className="border-4 border-black rounded-xl bg-red-200 px-4 py-3 font-bold text-sm flex items-start gap-2">
                  <X className="w-4 h-4 flex-shrink-0 mt-0.5" strokeWidth={3} />
                  <span>{authError}</span>
                </div>
              )}
            </form>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-2 text-center">
                  {['email', 'code', 'reset'].map((step, index) => {
                    const active = forgotStep === step;
                    const completed = ['email', 'code', 'reset'].indexOf(forgotStep) > index;
                    return (
                      <div key={step} className={`border-2 border-black rounded-xl py-2 text-xs font-black uppercase tracking-wider ${active ? 'bg-yellow-300' : completed ? 'bg-green-200' : 'bg-gray-100'}`}>
                        {step}
                      </div>
                    );
                  })}
                </div>

                {(forgotStep === 'email' || forgotStep === 'code' || forgotStep === 'reset') && (
                  <BrutalInput
                    icon={Mail}
                    type="email"
                    name="forgot_email"
                    value={forgotForm.email}
                    onChange={(e) => setForgotForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="Account email"
                    required
                  />
                )}

                {(forgotStep === 'code' || forgotStep === 'reset') && (
                  <BrutalInput
                    icon={Lock}
                    type="text"
                    name="forgot_code"
                    value={forgotForm.code}
                    onChange={(e) => setForgotForm((prev) => ({ ...prev, code: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) }))}
                    placeholder="6-digit code"
                    required
                  />
                )}

                {forgotStep === 'reset' && (
                  <>
                    <BrutalInput
                      icon={Lock}
                      type="password"
                      name="forgot_password"
                      value={forgotForm.password}
                      onChange={(e) => setForgotForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="New password"
                      required
                    />
                    <BrutalInput
                      icon={Lock}
                      type="password"
                      name="forgot_password_confirmation"
                      value={forgotForm.password_confirmation}
                      onChange={(e) => setForgotForm((prev) => ({ ...prev, password_confirmation: e.target.value }))}
                      placeholder="Confirm new password"
                      required
                    />
                  </>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <BrutalButton type="button" onClick={backToAuth} bgColor="bg-white" className="flex-1">
                    Back to Login
                  </BrutalButton>

                  {forgotStep === 'email' && (
                    <BrutalButton type="button" onClick={sendResetCode} disabled={forgotLoading} bgColor="bg-pink-400" className="flex-1 gap-2">
                      {forgotLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                      Send Code
                    </BrutalButton>
                  )}

                  {forgotStep === 'code' && (
                    <BrutalButton type="button" onClick={verifyResetCode} disabled={forgotLoading} bgColor="bg-teal-400" className="flex-1 gap-2">
                      {forgotLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                      Verify Code
                    </BrutalButton>
                  )}

                  {forgotStep === 'reset' && (
                    <BrutalButton type="button" onClick={resetPassword} disabled={forgotLoading} bgColor="bg-yellow-400" className="flex-1 gap-2">
                      {forgotLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                      Reset Password
                    </BrutalButton>
                  )}
                </div>

                {forgotStatus && (
                  <div className="border-4 border-black rounded-xl bg-green-200 px-4 py-3 font-bold text-sm">
                    {forgotStatus}
                  </div>
                )}

                {authError && (
                  <div className="border-4 border-black rounded-xl bg-red-200 px-4 py-3 font-bold text-sm flex items-start gap-2">
                    <X className="w-4 h-4 flex-shrink-0 mt-0.5" strokeWidth={3} />
                    <span>{authError}</span>
                  </div>
                )}
              </div>
            )}

            {authMode === 'auth' && (
            <div className="mt-6">
              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t-2 border-gray-300"></div>
                <span className="flex-shrink-0 mx-4 text-gray-500 font-bold text-sm uppercase">Or</span>
                <div className="flex-grow border-t-2 border-gray-300"></div>
              </div>

              <BrutalButton 
                type="button" 
                onClick={handleGoogleLogin}
                className="w-full mt-4 flex items-center justify-center bg-white hover:bg-gray-50 text-black border-4"
              >
                <GoogleIcon />
                Continue with Google
              </BrutalButton>
            </div>
            )}

            {authMode === 'auth' && (
            <div className="mt-8 text-center">
              <p className="font-medium">
                {type === 'login' ? "Don't have an account? " : "Already have an account? "}
                <button 
                  type="button"
                  onClick={() => setAuthModal({ isOpen: true, type: type === 'login' ? 'signup' : 'login' })}
                  className="font-black text-pink-600 hover:text-teal-600 underline decoration-4 underline-offset-4 transition-colors"
                >
                  {type === 'login' ? 'Sign up here' : 'Log in here'}
                </button>
              </p>
            </div>
            )}
          </BrutalCard>
        </div>
      </div>
    );
  };

  // --- Render ---

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-black font-sans selection:bg-pink-300 overflow-x-hidden">
      
      {/* Auth Modal Overlay */}
      <AuthModal />

      {/* Abstract Background Shapes spanning the whole app */}
      <div className="fixed inset-0 pointer-events-none -z-50 overflow-hidden opacity-20">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-pink-500 transform skew-x-12 translate-x-1/2"></div>
        <div className="absolute bottom-0 left-0 w-full h-64 bg-yellow-400 transform -skew-y-6 translate-y-32"></div>
      </div>

      {/* Navigation */}
      <nav className="fixed top-0 left-0 w-full z-50 bg-[#fcfcfc]/90 backdrop-blur-md border-b-4 border-black transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            {/* Logo */}
            <div 
              className="flex items-center gap-2 cursor-pointer group"
              onClick={() => scrollToSection('top')}
            >
              <div className="transition-transform transform-gpu">
                <AppLogo imgSrc={userCustomLogoUrl} />
              </div>
              <span className="text-2xl font-black tracking-tighter">FlashMaster</span>
            </div>

            {/* Desktop Links */}
            <div className="hidden md:flex items-center gap-8">
              <button onClick={() => scrollToSection('top')} className="font-bold text-lg hover:text-pink-600 hover:underline decoration-4 underline-offset-4 transition-all inline-block leading-none px-2">Home</button>
              <button onClick={() => scrollToSection('features')} className="font-bold text-lg hover:text-pink-600 hover:underline decoration-4 underline-offset-4 transition-all inline-block leading-none px-2">Features</button>
              <button onClick={() => scrollToSection('about')} className="font-bold text-lg hover:text-pink-600 hover:underline decoration-4 underline-offset-4 transition-all inline-block leading-none px-2">About Us</button>
            </div>

            {/* Auth Buttons */}
            <div className="flex items-center gap-3">
              <button 
                onClick={() => openAuthModal('login')}
                className="hidden sm:block font-bold text-lg hover:text-pink-600 hover:underline decoration-4 underline-offset-4 px-3 py-2 transition-all inline-block leading-none"
              >
                Log In
              </button>
              <BrutalButton 
                onClick={() => openAuthModal('signup')} 
                bgColor="bg-pink-400" 
                className="py-2 px-4 text-sm md:text-base"
              >
                Sign Up
              </BrutalButton>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="pt-20 min-h-[calc(100vh-80px-200px)]">
        <div className="space-y-24 pb-20">
          {/* Hero Section */}
          <section className="pt-12 md:pt-24 flex flex-col items-center text-center px-4 relative">
            {/* Decorative Background Elements */}
            <div className="absolute top-0 left-10 w-24 h-24 bg-teal-400 border-4 border-black rounded-full shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] -z-10 animate-bounce" style={{ animationDuration: '3s' }}></div>
            <div className="absolute top-20 right-10 w-16 h-16 bg-pink-500 border-4 border-black rotate-12 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] -z-10"></div>
            <div className="absolute bottom-10 left-1/4 w-20 h-20 bg-yellow-400 border-4 border-black rounded-xl -rotate-12 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] -z-10"></div>

            <div className="inline-block bg-white border-4 border-black rounded-full px-6 py-2 mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-yellow-500" />
              The #1 Fun Way to Learn!
            </div>
            
            <h1 className="text-5xl md:text-7xl font-black mb-6 leading-tight max-w-4xl text-black drop-shadow-sm">
              Master Any Language <br/>
              <span className="text-pink-600 bg-yellow-300 px-4 border-4 border-black rounded-xl inline-block mt-2 rotate-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                Faster & Funnier
              </span>
            </h1>
            
            <p className="text-xl md:text-2xl font-medium mb-10 max-w-2xl text-gray-800">
              Swipe, sort, and quiz your way to fluency with personalized flashcards that actually stick in your brain.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <BrutalButton onClick={() => openAuthModal('signup')} bgColor="bg-teal-400" className="text-xl flex items-center justify-center gap-2">
                Start Learning Free <ArrowRight className="w-6 h-6" />
              </BrutalButton>
              <BrutalButton onClick={() => openAuthModal('login')} bgColor="bg-white" className="text-xl">
                I already have an account
              </BrutalButton>
            </div>
          </section>

          {/* Features Section (Based exactly on the uploaded image headers) */}
          <section id="features" className="px-6 md:px-12 max-w-7xl mx-auto">
            <h2 className="text-4xl md:text-5xl font-black text-center mb-16">How It Works</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {/* Feature 1 */}
              <BrutalCard className="p-8 flex flex-col items-center text-center hover:-translate-y-2 transition-transform duration-300" bgColor="bg-[#ffeb99]">
                <div className="w-20 h-20 bg-yellow-400 border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center mb-6">
                  <Layers className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-black mb-2 uppercase tracking-wide">Swipe, Sort<br/>Master</h3>
                <p className="text-lg font-bold text-gray-800 bg-white px-3 py-1 border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] mb-4">
                  Flashcards at Your Fingertips
                </p>
                <p className="font-medium text-gray-700">Quickly organize your decks. Swipe right if you know it, left if you need more practice.</p>
              </BrutalCard>

              {/* Feature 2 */}
              <BrutalCard className="p-8 flex flex-col items-center text-center hover:-translate-y-2 transition-transform duration-300" bgColor="bg-[#b3f0ff]">
                <div className="w-20 h-20 bg-cyan-300 border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center mb-6">
                  <Brain className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-black mb-2 uppercase tracking-wide">Assess Your<br/>Knowledge</h3>
                 <p className="text-lg font-bold text-gray-800 bg-white px-3 py-1 border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] mb-4">
                  Diverse Quiz, Maximum Learning
                </p>
                <p className="font-medium text-gray-700">Test yourself with multiple-choice, typing, and matching quizzes to solidify your memory.</p>
              </BrutalCard>

              {/* Feature 3 */}
              <BrutalCard className="p-8 flex flex-col items-center text-center hover:-translate-y-2 transition-transform duration-300" bgColor="bg-[#ffb3d9]">
                <div className="w-20 h-20 bg-pink-400 border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center mb-6">
                  <Pencil className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-black mb-2 uppercase tracking-wide">Create, Edit,<br/>Refine</h3>
                <p className="text-lg font-bold text-gray-800 bg-white px-3 py-1 border-2 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] mb-4">
                  Personalized Flashcard Mastery
                </p>
                <p className="font-medium text-gray-700">Build your own decks tailored exactly to what you want to learn. Edit on the fly.</p>
              </BrutalCard>
            </div>
          </section>

          {/* About Us Section */}
          <section id="about" className="px-6 md:px-12 max-w-7xl mx-auto">
            <BrutalCard bgColor="bg-teal-400" className="p-10 md:p-16 flex flex-col md:flex-row items-center gap-12 overflow-hidden relative">
              {/* Fun background graphic inside card */}
              <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-yellow-300 rounded-full border-4 border-black z-0 opacity-50"></div>
              
              <div className="flex-1 relative z-10 text-white">
                <h2 className="text-4xl md:text-5xl font-black mb-6 text-black">About Our Mission</h2>
                <p className="text-xl font-bold mb-6 text-black drop-shadow-sm">
                  We believe learning shouldn't feel like a chore. It should feel like a game you can't put down.
                </p>
                <p className="text-lg font-medium text-black bg-white/80 p-4 border-2 border-black rounded-xl mb-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  Created by a team of language nerds and design enthusiasts, this app was born from our frustration with boring, gray, lifeless study tools. We injected vibrant colors, satisfying tactile feedback, and scientifically proven spaced-repetition algorithms to build the ultimate study buddy.
                </p>
                <ul className="space-y-4">
                  {['100% Free to start', 'Used by 50,000+ students', 'Scientifically proven methods'].map((item, i) => (
                    <li key={i} className="flex items-center gap-3 text-black font-bold text-lg">
                      <CheckCircle2 className="w-6 h-6 text-pink-600 bg-white rounded-full" /> {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex-1 w-full relative z-10 flex justify-center">
                {/* Mockup visual to replace an image */}
                <BrutalCard bgColor="bg-white" className="p-6 rotate-3 max-w-sm w-full">
                  <div className="w-full h-8 bg-yellow-400 border-b-4 border-black -mt-6 -mx-6 px-4 mb-6 rounded-t-xl flex items-center gap-2">
                    <div className="w-3 h-3 bg-red-400 border-2 border-black rounded-full"></div>
                    <div className="w-3 h-3 bg-yellow-300 border-2 border-black rounded-full"></div>
                    <div className="w-3 h-3 bg-green-400 border-2 border-black rounded-full"></div>
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 block">Card 1 of 20</span>
                    <h3 className="text-5xl font-black mb-8 py-10 border-4 border-black rounded-xl bg-[#f8f8f8] shadow-[inset_0px_0px_10px_rgba(0,0,0,0.1)]">
                      指示
                    </h3>
                    <div className="flex gap-4">
                      <BrutalButton className="w-full py-2" bgColor="bg-pink-300">Hard</BrutalButton>
                      <BrutalButton className="w-full py-2" bgColor="bg-teal-300">Easy</BrutalButton>
                    </div>
                  </div>
                </BrutalCard>
              </div>
            </BrutalCard>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-black text-white border-t-8 border-yellow-400 pt-16 pb-8 px-6 mt-12">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <AppLogo imgSrc={userCustomLogoUrl} className="w-8 h-8 rounded-md" iconSize="w-5 h-5" smallIconSize="w-3 h-3" />
              <span className="text-2xl font-black">FlashMaster</span>
            </div>
            <p className="font-medium text-gray-300 max-w-sm">
              Making studying less boring and more colorful since 2026. Join the revolution of fun learning.
            </p>
          </div>
          <div>
            <h4 className="text-xl font-bold mb-4 text-yellow-400">Navigation</h4>
            <ul className="space-y-2 font-medium">
              <li><button onClick={() => scrollToSection('top')} className="hover:text-pink-400 transition-colors">Home</button></li>
              <li><button onClick={() => scrollToSection('features')} className="hover:text-pink-400 transition-colors">Features</button></li>
              <li><button onClick={() => scrollToSection('about')} className="hover:text-pink-400 transition-colors">About Us</button></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xl font-bold mb-4 text-pink-400">Account</h4>
            <ul className="space-y-2 font-medium">
              <li><button onClick={() => openAuthModal('login')} className="hover:text-yellow-400 transition-colors">Log In</button></li>
              <li><button onClick={() => openAuthModal('signup')} className="hover:text-yellow-400 transition-colors">Sign Up Free</button></li>
            </ul>
          </div>
        </div>
        <div className="text-center font-bold text-sm text-gray-500 border-t-2 border-gray-800 pt-8">
          &copy; {new Date().getFullYear()} FlashMaster Inc. All rights reserved.
        </div>
      </footer>
    </div>
  );
}