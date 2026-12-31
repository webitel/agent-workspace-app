import {
	createAccountService,
	createContactsService,
	createMessagesService,
	createServiceConfig,
	createThreadsService,
} from '@webitel/chat-web-sdk';

// Shared config for all chat services; token read lazily to survive refreshes.
export const serviceConfig = createServiceConfig({
	baseUrl: import.meta.env.VITE_API_URL,
	accessToken: () => localStorage.getItem('access-token') ?? '',
});

export const threadsService = createThreadsService(serviceConfig);
export const messagesService = createMessagesService(serviceConfig);
export const accountService = createAccountService(serviceConfig);
export const contactsService = createContactsService(serviceConfig);
