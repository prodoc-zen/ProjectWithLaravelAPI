import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, XCircle } from 'lucide-react';

export default function GoogleAuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token = searchParams.get('token');
  const error = searchParams.get('error');

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      navigate('/dashboard', { replace: true });
      return;
    }

    const timeout = setTimeout(() => {
      navigate('/', { replace: true });
    }, 2200);

    return () => clearTimeout(timeout);
  }, [navigate, token]);

  return (
    <div className="min-h-screen bg-[#fcfcfc] flex items-center justify-center px-4">
      <div className="w-full max-w-md border-4 border-black rounded-2xl bg-white p-8 text-center shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        {error ? (
          <>
            <XCircle className="w-12 h-12 mx-auto mb-3 text-red-500" />
            <h1 className="text-2xl font-black mb-2">Google Sign-In Failed</h1>
            <p className="font-medium text-gray-700">{error}</p>
            <p className="text-sm font-bold text-gray-500 mt-3">Redirecting back...</p>
          </>
        ) : (
          <>
            <Loader2 className="w-12 h-12 mx-auto mb-3 animate-spin" />
            <h1 className="text-2xl font-black mb-2">Signing You In</h1>
            <p className="font-medium text-gray-700">Finalizing your Google login...</p>
          </>
        )}
      </div>
    </div>
  );
}
