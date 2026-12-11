export {};

declare global {
  interface Window {
    __MOD_AUTH_CONFIG__?: Partial<{
      googleClientId: string;
      adminEmail: string;
      projectName: string;
      bloggerDomain: string;
      allowedDomains: string[];
      assetsBaseUrl: string;
    }>;
    updateAccountUI?: () => void;
    openAccountSheet?: () => void;
    closeAccountSheet?: () => void;
    openCommunityMembers?: () => void;
    openStatsPage?: () => void;
    openProductsPage?: () => void;
    handleLogout?: () => Promise<void> | void;
  }
}
