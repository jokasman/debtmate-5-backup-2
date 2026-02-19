import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { LoadingScreen } from "@/components/LoadingScreen";
import { toast } from "sonner";

/**
 * Google OAuth Callback Page
 * 
 * This page handles the callback from Google OAuth.
 * Google redirects here with ?code=xxx&state=xxx query parameters.
 * 
 * Flow:
 * 1. Extract code and state from URL query params
 * 2. Validate state matches what we stored (CSRF protection)
 * 3. Send code to backend for exchange
 * 4. Backend exchanges code for tokens with Google
 * 5. Backend creates session and sets cookie
 * 6. Redirect to dashboard
 */
export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { exchangeCode, setUser } = useAuth();
  const hasProcessed = useRef(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processCallback = async () => {
      try {
        // Get authorization code from URL query params
        const code = searchParams.get('code');
        const state = searchParams.get('state');
        const errorParam = searchParams.get('error');

        // Check for OAuth errors
        if (errorParam) {
          const errorDescription = searchParams.get('error_description') || errorParam;
          console.error('OAuth error:', errorDescription);
          toast.error(`Erro de autenticação: ${errorDescription}`);
          navigate('/', { replace: true });
          return;
        }

        if (!code) {
          console.error('No authorization code found');
          toast.error('Código de autorização não encontrado');
          navigate('/', { replace: true });
          return;
        }

        // Validate state parameter (CSRF protection)
        const storedState = sessionStorage.getItem('oauth_state');
        if (state && storedState && state !== storedState) {
          console.error('State mismatch - possible CSRF attack');
          toast.error('Erro de segurança na autenticação');
          navigate('/', { replace: true });
          return;
        }

        // Clear stored state
        sessionStorage.removeItem('oauth_state');

        // Exchange code for session
        const userData = await exchangeCode(code, state);
        
        if (userData) {
          toast.success('Login efetuado com sucesso!');
          // Clear URL params and redirect to dashboard
          window.history.replaceState(null, '', '/dashboard');
          navigate('/dashboard', { replace: true, state: { user: userData } });
        } else {
          navigate('/', { replace: true });
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        setError(error.message || 'Erro na autenticação');
        toast.error(error.message || 'Erro na autenticação');
        
        // Wait a bit before redirecting so user sees the error
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 2000);
      }
    };

    processCallback();
  }, [exchangeCode, navigate, searchParams, setUser]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-destructive" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-lg font-semibold mb-2">Erro na Autenticação</h1>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <p className="text-xs text-muted-foreground">A redirecionar...</p>
        </div>
      </div>
    );
  }

  return <LoadingScreen />;
}
