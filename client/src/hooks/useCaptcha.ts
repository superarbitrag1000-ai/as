import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

// reCAPTCHA v3 hook for verification
declare global {
  interface Window {
    grecaptcha: any;
  }
}

interface CaptchaConfig {
  siteKey: string;
  minScore: number;
  enabled: boolean;
}

export function useCaptcha() {
  const [isLoaded, setIsLoaded] = useState(false);

  // Get captcha configuration from server
  const { data: config } = useQuery<CaptchaConfig>({
    queryKey: ['/api/captcha/config'],
    retry: false,
  });

  // Load reCAPTCHA script
  useEffect(() => {
    if (!config?.enabled || !config?.siteKey) return;

    // Check if script is already loaded
    if (window.grecaptcha) {
      setIsLoaded(true);
      return;
    }

    // Load reCAPTCHA script
    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/api.js?render=${config.siteKey}`;
    script.async = true;
    script.defer = true;
    
    script.onload = () => {
      window.grecaptcha.ready(() => {
        setIsLoaded(true);
      });
    };

    document.head.appendChild(script);

    return () => {
      // Cleanup if needed
      const existingScript = document.querySelector(`script[src*="recaptcha"]`);
      if (existingScript) {
        document.head.removeChild(existingScript);
      }
    };
  }, [config]);

  // Execute reCAPTCHA verification
  const executeRecaptcha = async (action: string): Promise<string | null> => {
    if (!config?.enabled) {
      console.warn('reCAPTCHA отключена');
      return null;
    }

    if (!isLoaded || !window.grecaptcha) {
      console.warn('reCAPTCHA не загружена');
      return null;
    }

    try {
      // Проверяем, что grecaptcha.execute доступна
      if (typeof window.grecaptcha.execute !== 'function') {
        console.error('grecaptcha.execute не доступна');
        return null;
      }

      const token = await window.grecaptcha.execute(config.siteKey, { action });
      console.log('reCAPTCHA токен получен успешно');
      return token;
    } catch (error) {
      console.error('Ошибка выполнения reCAPTCHA:', error);
      return null;
    }
  };

  // Verify token on server
  const verifyToken = async (token: string, action: string): Promise<boolean> => {
    if (!token) return false;

    try {
      const response: any = await apiRequest('POST', '/api/captcha/verify', {
        token,
        action,
      });
      return response.success;
    } catch (error) {
      console.error('Token verification error:', error);
      return false;
    }
  };

  return {
    isLoaded,
    isEnabled: config?.enabled || false,
    executeRecaptcha,
    verifyToken,
    config,
  };
}