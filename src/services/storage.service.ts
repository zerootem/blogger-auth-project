const PREFIX = 'modweeb:';
const KEYS = {
  LAST_VISITED_ARTICLE: `${PREFIX}last-visited-article`,
  SESSION_START: `${PREFIX}session-start`,
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`تعذر حفظ بيانات ${key}:`, error);
  }
}

export const storageService = {
  getLastVisitedArticle(): { title: string; url: string } | null {
    return safeRead(KEYS.LAST_VISITED_ARTICLE, null);
  },
  setLastVisitedArticle(title: string, url: string): void {
    safeWrite(KEYS.LAST_VISITED_ARTICLE, { title, url });
  },
  getSessionStartTime(): string | null {
    try {
      return sessionStorage.getItem(KEYS.SESSION_START);
    } catch {
      return null;
    }
  },
  setSessionStartTime(startedAt = new Date().toISOString()): void {
    try {
      sessionStorage.setItem(KEYS.SESSION_START, startedAt);
    } catch (error) {
      console.warn('تعذر حفظ وقت الجلسة على هذا المتصفح:', error);
    }
  },
  clearAppData(): void {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(PREFIX)) localStorage.removeItem(key);
      }
      sessionStorage.removeItem(KEYS.SESSION_START);
    } catch (error) {
      console.warn('تعذر مسح بيانات مود ويب المحلية:', error);
    }
  },
};
