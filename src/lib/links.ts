export const SITE_LINKS = {
  repo: 'https://github.com/amitray007/wall-e',
  authorGitHub: 'https://github.com/amitray007',
  authorHandle: '@amitray007',
  authorX: 'https://x.com/Niyxuis',
  // A fork can point this at its own page with the VITE_BUY_ME_A_COFFEE_URL build variable.
  buyMeACoffee: (import.meta.env.VITE_BUY_ME_A_COFFEE_URL as string | undefined) || 'https://buymeacoffee.com/nyxuis',
  tokenHelp:
    'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens',
} as const;
