/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly VITE_STAGING_ENV: string;
	readonly VITE_CHAT_WEB_SOCKET_URL: string;
	readonly VITE_CRM_URL: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}

// `focus({ focusVisible })` is in the HTML spec and in Chrome, not yet in
// TypeScript's DOM lib
interface FocusOptions {
	focusVisible?: boolean;
}

declare module '@webitel/styleguide/agent-workspace-app';
