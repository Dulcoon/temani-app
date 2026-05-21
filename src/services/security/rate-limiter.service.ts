const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(ip: string): { success: boolean; limit: number; remaining: number; resetTime: number } {
  // Configurable via .env, default 20 requests per hour
  const maxRequests = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "20", 10);
  const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || "3600000", 10);
  
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  
  if (!record || now > record.resetTime) {
    // New or expired window
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return { success: true, limit: maxRequests, remaining: maxRequests - 1, resetTime: now + windowMs };
  }
  
  if (record.count >= maxRequests) {
    return { success: false, limit: maxRequests, remaining: 0, resetTime: record.resetTime };
  }
  
  record.count += 1;
  return { success: true, limit: maxRequests, remaining: maxRequests - record.count, resetTime: record.resetTime };
}
