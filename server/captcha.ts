// Интеграция Google reCAPTCHA v3 для защиты от ботов

export class CaptchaService {
  private static readonly SECRET_KEY = process.env.RECAPTCHA_SECRET_KEY || "6LcZY4crAAAAAG4p7Aqm4nSPTpvYJqyFou2pdsEA";
  private static readonly VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
  private static readonly MIN_SCORE = 0.7; // Минимальный балл для подтверждения человека

  /**
   * Verify reCAPTCHA token from client
   * @param token - reCAPTCHA token from frontend
   * @param action - Expected action name (login, register, etc.)
   * @param remoteip - Optional client IP address
   * @returns Promise with verification result
   */
  static async verifyToken(
    token: string, 
    action: string, 
    remoteip?: string
  ): Promise<{
    success: boolean;
    score?: number;
    action?: string;
    error?: string;
    details?: any;
  }> {
    if (!token) {
      return { success: false, error: 'Token is missing' };
    }

    if (!this.SECRET_KEY) {
      console.error('reCAPTCHA secret key not configured');
      return { success: false, error: 'reCAPTCHA service not configured' };
    }

    try {
      // Prepare verification data
      const data = new URLSearchParams({
        secret: this.SECRET_KEY,
        response: token,
      });

      // Add remote IP if provided
      if (remoteip) {
        data.append('remoteip', remoteip);
      }

      // Make verification request to Google
      const response = await fetch(this.VERIFY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: data,
      });

      const result = await response.json();

      // Check basic success
      if (!result.success) {
        console.error('reCAPTCHA verification failed:', result['error-codes']);
        return {
          success: false,
          error: 'reCAPTCHA verification failed',
          details: result,
        };
      }

      // Check action match (v3 feature)
      if (result.action && result.action !== action) {
        console.error(`Action mismatch: expected ${action}, got ${result.action}`);
        return {
          success: false,
          error: 'Action mismatch',
          details: result,
        };
      }

      // Check score (v3 feature)
      if (result.score !== undefined && result.score < this.MIN_SCORE) {
        console.error(`Low reCAPTCHA score: ${result.score} < ${this.MIN_SCORE}`);
        return {
          success: false,
          error: 'Low verification score',
          score: result.score,
          details: result,
        };
      }

      // All checks passed
      console.log('reCAPTCHA verification successful:', {
        action: result.action,
        score: result.score,
        hostname: result.hostname,
      });

      return {
        success: true,
        score: result.score,
        action: result.action,
      };
    } catch (error) {
      console.error('reCAPTCHA verification error:', error);
      return {
        success: false,
        error: 'Network error during verification',
      };
    }
  }

  /**
   * Middleware function for Express routes
   * @param action - Expected action name
   * @returns Express middleware function
   */
  static createMiddleware(action: string) {
    return async (req: any, res: any, next: any) => {
      const token = req.body.captchaToken || req.headers['x-captcha-token'];
      const remoteip = req.ip || req.connection.remoteAddress;

      const result = await this.verifyToken(token, action, remoteip);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: 'Проверка безопасности не пройдена',
          error: result.error,
        });
      }

      // Add captcha info to request for further processing
      req.captcha = result;
      next();
    };
  }

  /**
   * Check if reCAPTCHA is properly configured
   */
  static isConfigured(): boolean {
    return !!this.SECRET_KEY && this.SECRET_KEY !== 'your-secret-key';
  }

  /**
   * Get public configuration for frontend
   */
  static getPublicConfig() {
    return {
      siteKey: process.env.RECAPTCHA_SITE_KEY || "6LcZY4crAAAAABXxvTk9FbLcQz4qlFGklSMG8nqQ",
      minScore: this.MIN_SCORE,
      enabled: this.isConfigured(),
    };
  }
}