import { createContext, useContext, useState, useCallback, useEffect } from 'react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Storage key for session token fallback
const SESSION_TOKEN_KEY = 'debtmate_session_token';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

/**
 * Get stored session token from localStorage (fallback for when cookies don't work)
 */
const getStoredToken = () => {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
};

/**
 * Store session token in localStorage
 */
const storeToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch (e) {
    console.warn('Failed to store token:', e);
  }
};

/**
 * Create fetch options with credentials and optional Authorization header
 */
const createFetchOptions = (options = {}) => {
  const token = getStoredToken();
  const headers = { ...options.headers };
  
  // Add Authorization header if we have a stored token
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return {
    ...options,
    credentials: 'include', // Always include cookies
    headers,
  };
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Check auth on mount
  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      // If we have a stored token, try to validate it
      checkAuth();
    }
  }, []);

  const checkAuth = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `${API_URL}/api/auth/me`,
        createFetchOptions()
      );
      
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        return userData;
      } else {
        // Clear invalid token
        storeToken(null);
        setUser(null);
        return null;
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async () => {
    try {
      // Get the Google OAuth URL from the backend
      const callbackUrl = `${window.location.origin}/auth/callback`;
      
      const response = await fetch(
        `${API_URL}/api/auth/google/url?redirect_uri=${encodeURIComponent(callbackUrl)}`,
        createFetchOptions()
      );
      
      if (response.ok) {
        const data = await response.json();
        // Store state in sessionStorage for validation after redirect
        sessionStorage.setItem('oauth_state', data.state);
        // Redirect to Google OAuth consent screen
        window.location.href = data.auth_url;
      } else {
        console.error('Failed to get auth URL:', await response.text());
        // Fallback: build URL client-side if backend fails
        const clientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;
        if (clientId) {
          const state = Math.random().toString(36).substring(2);
          sessionStorage.setItem('oauth_state', state);
          const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: callbackUrl,
            response_type: 'code',
            scope: 'openid email profile',
            access_type: 'offline',
            prompt: 'select_account',
            state: state
          });
          window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
        }
      }
    } catch (error) {
      console.error('Login error:', error);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(
        `${API_URL}/api/auth/logout`,
        createFetchOptions({ method: 'POST' })
      );
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear local storage token
      storeToken(null);
      setUser(null);
      window.location.href = '/';
    }
  }, []);

  const exchangeCode = useCallback(async (code, state) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/google/exchange`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ code, state }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Store session token in localStorage as fallback
        if (data.session_token) {
          storeToken(data.session_token);
          console.log('Session token stored in localStorage');
        }
        
        // Remove session_token from user data before storing
        const { session_token, ...userData } = data;
        setUser(userData);
        return userData;
      } else {
        const error = await response.json();
        throw new Error(error.detail || 'Authentication failed');
      }
    } catch (error) {
      console.error('Code exchange error:', error);
      throw error;
    }
  }, []);

  const value = {
    user,
    setUser,
    isLoading,
    checkAuth,
    login,
    logout,
    exchangeCode,
    // Export helper for other components that need to make authenticated requests
    createFetchOptions,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Export the helper for use in other files
export { createFetchOptions, getStoredToken };
