import type { Page } from '@playwright/test';

import {
	chatDistribute,
	chatTaskFrame,
	type MockedSocket,
} from './fixtures/mocks';
import { expect, test } from './fixtures/test';

/**
 * The active chat's Chat tab (AC_03.02.01–05) rendered by @webitel/ui-chats/v2:
 * history with dividers, system notices and delivery ticks, and the composer.
 */

const THREAD_ID = 'e2e-thread-chat';
const ATTEMPT_ID = 102;

/** 1x1 png: served for history images and picked as an attachment */
const PNG_1X1 = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
	'base64',
);

const AGENT = {
	id: 'm-agent',
	contact: {
		name: 'Alina Timoshenko',
		type: 'webitel',
		sub: '42',
		iss: 'webitel',
	},
};
const CLIENT = {
	id: 'm-client',
	contact: {
		name: 'Jane Doe',
		type: 'telegram',
		sub: 'client-1',
		iss: 'telegram',
	},
};

// the mocked user the app signs in as is 1 (`e2e/fixtures/mocks.ts`)
const SIGNED_IN_AGENT = {
	...AGENT,
	contact: {
		...AGENT.contact,
		sub: '1',
	},
};
const COLLEAGUE = {
	id: 'm-colleague',
	contact: {
		name: 'Oleh Bondar',
		type: 'webitel',
		sub: '7',
		iss: 'webitel',
	},
};
const BOT = {
	id: 'm-bot',
	contact: {
		name: 'Helper',
		type: 'webchat',
		sub: 'bot-1',
		iss: 'bot',
		is_bot: true,
	},
};

const now = Date.now();
const DAY = 24 * 60 * 60 * 1000;

// API answers newest → oldest, snake_case on the wire
const HISTORY = [
	{
		id: 'msg-3',
		seq: '3',
		created_at: String(now - 60_000),
		sender: AGENT,
		body: 'Hi! Let’s check this together.',
	},
	{
		id: 'msg-2',
		seq: '2',
		created_at: String(now - 120_000),
		sender: AGENT,
		system: {
			type: 'transferred',
		},
	},
	{
		id: 'msg-1',
		seq: '1',
		created_at: String(now - 3 * DAY),
		sender: CLIENT,
		body: 'Can we try resetting the password?',
	},
];

type HistoryMessage = Record<string, unknown>;

/** `count` text messages, newest first (the API order), numbered from `from`. */
const textMessages = (count: number, from = 1): HistoryMessage[] =>
	Array.from(
		{
			length: count,
		},
		(_, i) => {
			const n = from + count - 1 - i;
			return {
				id: `bulk-${n}`,
				seq: String(n),
				created_at: String(now - (1000 - n) * 60_000),
				sender: n % 2 ? CLIENT : AGENT,
				body: `Message number ${n}`,
			};
		},
	);

async function mockThread(
	page: Page,
	{
		sendStatus = 200,
		history = HISTORY,
		older,
		members = [
			AGENT,
			CLIENT,
		],
		account = AGENT,
		accountStatus = 200,
		ownReadUpToSeq,
	}: {
		sendStatus?: number;
		history?: HistoryMessage[];
		/** who is in the thread */
		members?: Record<string, unknown>[];
		/** the operator's own account in the chat backend */
		account?: typeof AGENT;
		/** anything but 200 leaves the account unknown */
		accountStatus?: number;
		/** served for the next request that carries a cursor; the first page then links to it */
		older?: HistoryMessage[];
		/**
		 * The operator's own read position on the thread, which the backend does
		 * not send yet (KI-2): given, the chat opens with "New messages"
		 */
		ownReadUpToSeq?: string;
	} = {},
) {
	const requests: URL[] = [];
	// 1x1 png for every image the history points at
	await page.route('**/e2e-media/**', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'image/png',
			body: PNG_1X1,
		});
	});
	await page.route('**/api/v1/auth/token', async (route) => {
		await route.fulfill({
			status: accountStatus,
			contentType: 'application/json',
			body: JSON.stringify(
				accountStatus === 200
					? {
							contact: account.contact,
						}
					: {
							message: 'failed',
						},
			),
		});
	});
	await page.route(`**/api/v1/threads/${THREAD_ID}`, async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				id: THREAD_ID,
				subject: 'Jane Doe',
				members,
				read_states: [
					{
						member_id: CLIENT.id,
						delivered_up_to_seq: '3',
						read_up_to_seq: '3',
					},
					...(ownReadUpToSeq
						? [
								{
									member_id: AGENT.id,
									read_up_to_seq: ownReadUpToSeq,
								},
							]
						: []),
				],
			}),
		});
	});
	await page.route(`**/api/v1/${THREAD_ID}/messages**`, async (route) => {
		const url = new URL(route.request().url());
		requests.push(url);
		const isOlderPage = url.searchParams.has('cursor.id');
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				items: isOlderPage ? (older ?? []) : history,
				...(!isOlderPage && older
					? {
							next_cursor: {
								id: 'cursor-older',
							},
						}
					: {}),
			}),
		});
	});
	await page.route('**/api/v1/messages/text', async (route) => {
		await route.fulfill({
			status: sendStatus,
			contentType: 'application/json',
			body: JSON.stringify(
				sendStatus === 200
					? {
							id: 'msg-sent',
						}
					: {
							message: 'failed',
						},
			),
		});
	});
	return {
		/** every history request the page has made, in order */
		requests,
	};
}

async function openChat(page: Page, socket: MockedSocket) {
	await page.goto('chats');
	// the SDK drops `channel` frames until the agent session exists
	await expect(
		page.getByRole('combobox', {
			name: 'Online',
		}),
	).toBeVisible({
		timeout: 30_000,
	});

	socket.send(
		'channel',
		chatTaskFrame('distribute', {
			attemptId: ATTEMPT_ID,
			distribute: chatDistribute({
				threadId: THREAD_ID,
				subject: 'Jane Doe',
			}),
		}),
	);
	socket.send(
		'channel',
		chatTaskFrame('bridged', {
			attemptId: ATTEMPT_ID,
		}),
	);

	await page.locator('.chat-preview').first().click();
	await expect(page.locator('.chat-history')).toBeVisible();
}

/**
 * Scrolls the history to its top and waits for `expected` to show up. For a
 * moment after a chat opens the history re-pins itself to the bottom while late
 * layout settles, which undoes an early scroll; retry until it sticks.
 */
async function scrollUpUntil(page: Page, expected: () => Promise<void>) {
	const scroller = page.locator('.chat-history__scroll');
	await expect(async () => {
		/**
		 * @author Oleksandr Palonnyi
		 * a single jump to the top fires one scroll event, and ui-chats handles it before
		 * vueuse has cleared arrivedState.bottom, so the button is reset and never shown;
		 * a second event one frame later sees the fresh state, as a real wheel scroll would
		 * [WTEL-WS-13](https://webitel.atlassian.net/browse/WTEL-WS-13)
		 */
		await scroller.evaluate(async (el) => {
			el.scrollTop = 1;
			await new Promise(requestAnimationFrame);
			el.scrollTop = 0;
		});
		await expected();
	}).toPass({
		timeout: 15_000,
	});
}

const composerField = (page: Page) => page.locator('.chat-composer textarea');

/**
 * Answers the storage upload only when `release()` is called, so a test can
 * look at the message while its files are still uploading; then answers the
 * document send. Returns the document sends' bodies and the order of sends.
 */
async function mockHeldUpload(page: Page) {
	let release = () => {};
	const released = new Promise<void>((resolve) => {
		release = resolve;
	});
	const documentSends: Record<string, unknown>[] = [];
	let uploadRequests = 0;
	await page.route('**/storage/file/*/upload?channel=chat', async (route) => {
		uploadRequests += 1;
		// one stored file per multipart part, with its name and type, as storage answers
		const parts = [
			...(route.request().postData() ?? '').matchAll(
				/filename="([^"]+)"\r\nContent-Type: ([^\r\n]+)/g,
			),
		].map(([, name, mime]) => ({
			name,
			mime,
		}));
		await released;
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify(
				parts.map(({ name, mime }, index) => ({
					id: 501 + index,
					name,
					size: 68,
					mime,
					shared: `/e2e-media/${name}`,
				})),
			),
		});
	});
	const sendOrder: string[] = [];
	await page.route('**/api/v1/messages/document', async (route) => {
		sendOrder.push('document');
		documentSends.push(route.request().postDataJSON());
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				id: 'msg-files',
			}),
		});
	});
	// registered after mockThread's, so it sees each text send first, then lets
	// mockThread's route answer it
	await page.route('**/api/v1/messages/text', async (route) => {
		sendOrder.push(`text: ${route.request().postDataJSON().body}`);
		await route.fallback();
	});
	return {
		release,
		documentSends,
		/** how many uploads started, answered or still held */
		uploadRequests: () => uploadRequests,
		/** document and text sends, in the order they reached the server */
		sendOrder,
	};
}

/** Paperclip → menu item → OS picker with `files` → the "Attach files" modal. */
async function pickAttachments({
	page,
	kind,
	files,
}: {
	page: Page;
	kind: 'media' | 'files';
	files: {
		name: string;
		mimeType: string;
		buffer: Buffer;
	}[];
}) {
	await page.locator('[data-test="chat-attach-button"]').click();
	const chooser = page.waitForEvent('filechooser');
	await page.locator(`[data-test="chat-attach-menu-${kind}"]`).click();
	await (await chooser).setFiles(files);
	await expect(page.locator('[data-test="chat-attach-modal"]')).toBeVisible();
}

const png = (name: string) => ({
	name,
	mimeType: 'image/png',
	buffer: PNG_1X1,
});

/** Answers the snooze request with `status`; returns how many were made. */
async function mockSnooze(page: Page, status = 200) {
	const calls: string[] = [];
	await page.route(`**/api/v1/threads/${THREAD_ID}/snooze`, async (route) => {
		calls.push(route.request().method());
		await route.fulfill({
			status,
			contentType: 'application/json',
			body: JSON.stringify(
				status === 200
					? {}
					: {
							message: 'forbidden',
						},
			),
		});
	});
	return calls;
}

const listTab = (page: Page, name: string) =>
	page.locator('.chat-previews-tabs .wt-tab', {
		hasText: name,
	});

test.describe('chat thread', () => {
	test.beforeEach(() => {
		test.setTimeout(60_000);
	});

	test('renders the history with day dividers, a system notice and ticks', async ({
		page,
		socket,
	}) => {
		await mockThread(page);
		await openChat(page, socket);

		await expect(page.locator('.chat-message')).toHaveCount(2);
		await expect(page.locator('.chat-date-divider')).toHaveCount(2);
		await expect(page.locator('.chat-date-divider').last()).toHaveText('Today');
		await expect(page.locator('.chat-system-notice')).toContainText(
			'Alina Timoshenko transferred the chat',
		);

		const own = page.locator('.chat-message--outgoing');
		await expect(own).toHaveCount(1);
		await expect(own.locator('.message-status--read')).toBeVisible();
		await expect(
			page.locator(
				'.chat-message:not(.chat-message--outgoing) .message-status',
			),
		).toHaveCount(0);
	});

	test('reads the thread up to the newest message on open', async ({
		page,
		socket,
	}) => {
		await mockThread(page);
		const reads: unknown[] = [];
		await page.route(`**/api/v1/threads/${THREAD_ID}/read`, async (route) => {
			reads.push(route.request().postDataJSON());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: '{}',
			});
		});
		await openChat(page, socket);

		// history messages carry no thread id, so the read goes through the thread
		await expect
			.poll(() => reads)
			.toContainEqual({
				id: 'msg-3',
			});
	});

	test.describe('between colleagues', () => {
		const internalMembers = [
			SIGNED_IN_AGENT,
			COLLEAGUE,
			BOT,
		];
		const internalHistory = [
			{
				id: 'msg-3',
				seq: '3',
				created_at: String(now - 60_000),
				sender: SIGNED_IN_AGENT,
				body: 'Mine',
			},
			{
				id: 'msg-2',
				seq: '2',
				created_at: String(now - 120_000),
				sender: BOT,
				body: 'From the bot',
			},
			{
				id: 'msg-1',
				seq: '1',
				created_at: String(now - 180_000),
				sender: COLLEAGUE,
				body: 'From the colleague',
			},
		];

		// accepted with its window open: the thread was read before they joined
		test('puts the operator’s messages on their side once they join the open chat', async ({
			page,
			socket,
		}) => {
			const members = [
				COLLEAGUE,
				BOT,
			];
			await mockThread(page, {
				members,
				history: internalHistory,
				account: SIGNED_IN_AGENT,
			});
			await openChat(page, socket);
			await expect(page.locator('.chat-message')).toHaveCount(3);
			const own = page.locator('.chat-message--outgoing');
			await expect(own).toHaveCount(0);

			members.push(SIGNED_IN_AGENT);
			socket.sendChatEvent('member_added_event', {
				thread_id: THREAD_ID,
			});

			await expect(own).toHaveCount(1);
			await expect(own).toContainText('Mine');
		});

		test('puts only the operator’s own messages on the outgoing side', async ({
			page,
			socket,
		}) => {
			await mockThread(page, {
				members: internalMembers,
				history: internalHistory,
				account: SIGNED_IN_AGENT,
			});
			await openChat(page, socket);

			await expect(page.locator('.chat-message')).toHaveCount(3);
			const own = page.locator('.chat-message--outgoing');
			await expect(own).toHaveCount(1);
			await expect(own).toContainText('Mine');
		});

		test('still tells them apart when the chat account does not load', async ({
			page,
			socket,
		}) => {
			await mockThread(page, {
				members: internalMembers,
				history: internalHistory,
				accountStatus: 500,
			});
			await openChat(page, socket);

			await expect(page.locator('.chat-message')).toHaveCount(3);
			const own = page.locator('.chat-message--outgoing');
			await expect(own).toHaveCount(1);
			await expect(own).toContainText('Mine');
		});
	});

	test('clears the field once a message is sent', async ({ page, socket }) => {
		await mockThread(page);
		await openChat(page, socket);

		await composerField(page).fill('Thanks, it worked');
		await composerField(page).press('Enter');

		await expect(composerField(page)).toHaveValue('');
	});

	test('keeps a failed message in the history and clears the field', async ({
		page,
		socket,
	}) => {
		await mockThread(page, {
			sendStatus: 500,
		});
		await openChat(page, socket);

		await composerField(page).fill('Will this go through?');
		await composerField(page).press('Enter');

		await expect(
			page.locator('.chat-history').getByText('Will this go through?'),
		).toBeVisible();
		await expect(composerField(page)).toBeEnabled();
		await expect(composerField(page)).toHaveValue('');
	});

	test('sends a failed message once more on Retry', async ({
		page,
		socket,
	}) => {
		await mockThread(page, {
			sendStatus: 500,
		});
		await openChat(page, socket);

		await composerField(page).fill('Will this go through?');
		await composerField(page).press('Enter');
		const bubble = page.locator('.chat-message').filter({
			hasText: 'Will this go through?',
		});
		await expect(bubble.locator('.message-failure')).toContainText('Not sent');

		const sends: unknown[] = [];
		await page.route('**/api/v1/messages/text', async (route) => {
			sends.push(route.request().postDataJSON());
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({
					id: 'msg-sent',
				}),
			});
		});
		await bubble
			.getByRole('button', {
				name: 'Retry',
			})
			.click();

		await expect(bubble.locator('.message-failure')).toHaveCount(0);
		await expect(bubble.locator('.message-status--sending')).toHaveCount(0);
		await expect(page.locator('.chat-message')).toHaveCount(
			HISTORY.filter(({ system }) => !system).length + 1,
		);
		expect(sends).toEqual([
			expect.objectContaining({
				body: 'Will this go through?',
			}),
		]);
	});

	test('loads older messages at the top and keeps the reading position', async ({
		page,
		socket,
	}) => {
		const { requests } = await mockThread(page, {
			history: textMessages(40, 11),
			older: textMessages(10, 1),
		});
		await openChat(page, socket);
		const scroller = page.locator('.chat-history__scroll');

		// opens on the newest message
		await expect(
			page.locator('.chat-history').getByText('Message number 50'),
		).toBeVisible();
		await expect(
			page.getByText('Message number 5', {
				exact: true,
			}),
		).toHaveCount(0);

		await scrollUpUntil(page, () =>
			expect(
				page.getByText('Message number 5', {
					exact: true,
				}),
			).toBeAttached({
				timeout: 1_000,
			}),
		);

		await expect(
			page.getByText('Message number 5', {
				exact: true,
			}),
		).toBeAttached();
		await expect
			.poll(() =>
				// the page before the oldest message shown
				requests.some((url) => url.searchParams.get('cursor.id') === 'bulk-11'),
			)
			.toBe(true);
		await expect(page.locator('.chat-history__sentinel')).toHaveCount(0);

		// the message that was on top before the load is still in view, not the oldest one
		const box = await scroller.boundingBox();
		const anchor = await page
			.getByText('Message number 11', {
				exact: true,
			})
			.boundingBox();
		expect(
			anchor && box && anchor.y >= box.y - 1 && anchor.y <= box.y + box.height,
		).toBe(true);
	});

	test('offers a way back to the newest message after scrolling up', async ({
		page,
		socket,
	}) => {
		await mockThread(page, {
			history: textMessages(40),
		});
		await openChat(page, socket);
		const scroller = page.locator('.chat-history__scroll');
		const toBottom = page.locator('.scroll-to-bottom-btn');

		await expect(toBottom).toHaveCount(0);

		await scrollUpUntil(page, () =>
			expect(toBottom).toBeVisible({
				timeout: 1_000,
			}),
		);

		await toBottom.getByRole('button').click();
		await expect(toBottom).toHaveCount(0);
		await expect
			.poll(() =>
				scroller.evaluate(
					(el) => el.scrollHeight - el.scrollTop - el.clientHeight,
				),
			)
			.toBeLessThan(3);
	});

	test('opens one gallery across every image in the history', async ({
		page,
		socket,
	}) => {
		const picture = (id: string) => ({
			id,
			url: `/e2e-media/${id}.png`,
			mime: 'image/png',
			width: 400,
			height: 300,
		});
		await mockThread(page, {
			history: [
				{
					id: 'img-2',
					seq: '2',
					created_at: String(now - 60_000),
					sender: AGENT,
					body: 'Here is the second screenshot',
					images: [
						picture('second'),
					],
				},
				{
					id: 'img-1',
					seq: '1',
					created_at: String(now - 120_000),
					sender: CLIENT,
					body: 'First screenshot',
					images: [
						picture('first'),
					],
				},
			],
		});
		await openChat(page, socket);

		const gallery = page.locator('.p-galleria');

		// the newer message's image is 2 of 2 across the whole history; a gallery
		// per message would say 1/1
		await page.locator('[data-test="chat-image-cell"]').last().click();
		await expect(gallery).toBeVisible();
		await expect(gallery).toContainText('2/2');

		await page.keyboard.press('Escape');
		await expect(gallery).toHaveCount(0);

		await page.locator('[data-test="chat-image-cell"]').first().click();
		await expect(gallery).toContainText('1/2');
	});

	test('draws documents as download cards and undrawable images as named cards', async ({
		page,
		socket,
	}) => {
		await mockThread(page, {
			history: [
				{
					id: 'doc-1',
					seq: '1',
					created_at: String(now - 60_000),
					sender: CLIENT,
					body: 'Photo and invoice',
					images: [
						{
							id: 'heic-1',
							url: '/e2e-media/IMG_0042.HEIC?sig=abc',
							mime: 'image/heic',
						},
					],
					documents: [
						{
							id: 'pdf-1',
							url: '/e2e-media/invoice.pdf',
							mime: 'application/pdf',
							name: 'invoice.pdf',
							size: '2048',
						},
					],
				},
			],
		});
		await openChat(page, socket);

		const cards = page.locator('[data-test="chat-file-card"]');
		await expect(cards).toHaveCount(2);
		await expect(page.locator('[data-test="chat-image-cell"]')).toHaveCount(0);

		await expect(
			cards.filter({
				hasText: 'IMG_0042.HEIC',
			}),
		).toBeVisible();
		const invoice = cards.filter({
			hasText: 'invoice.pdf',
		});
		await expect(invoice).toContainText('2 Kb');
		await expect(invoice).toHaveAttribute('href', /invoice\.pdf$/);
		await expect(invoice).toHaveAttribute('download', '');
		await expect(
			page.locator('.chat-history').getByText('Photo and invoice'),
		).toBeVisible();
	});
	// AC_03.02.01, AC_03.02.03
	// AC_30.01.01–06, AC_30.01.11
	test.describe('attaching files', () => {
		test('sends photos with the draft as caption, blurred while they upload', async ({
			page,
			socket,
		}) => {
			await mockThread(page);
			const upload = await mockHeldUpload(page);
			await openChat(page, socket);

			await composerField(page).fill('Here are the photos');
			await pickAttachments({
				page,
				kind: 'media',
				files: [
					png('one.png'),
					png('two.png'),
					png('three.png'),
				],
			});
			const modal = page.locator('[data-test="chat-attach-modal"]');
			await expect(modal).toContainText('Selected files (3)');
			await expect(
				modal.locator('[data-test="chat-attach-caption"] textarea'),
			).toHaveValue('Here are the photos');

			await modal.locator('[data-test="chat-attach-send"]').click();

			await expect(modal).toHaveCount(0);
			await expect(composerField(page)).toHaveValue('');
			const bubble = page.locator('.chat-message').filter({
				hasText: 'Here are the photos',
			});
			await expect(bubble.locator('[data-test="chat-image-cell"]')).toHaveCount(
				3,
			);
			await expect(
				bubble.locator('[data-test="chat-attachment-sending"]'),
			).toHaveCount(3);

			// the operator keeps typing while the upload runs, but the send waits
			await composerField(page).fill('One more thing');
			await composerField(page).press('Enter');
			await expect(composerField(page)).toHaveValue('One more thing');

			upload.release();

			await expect(
				bubble.locator('[data-test="chat-attachment-sending"]'),
			).toHaveCount(0);
			expect(upload.documentSends).toEqual([
				expect.objectContaining({
					body: 'Here are the photos',
					documents: [
						expect.objectContaining({
							file_name: 'one.png',
						}),
						expect.objectContaining({
							file_name: 'two.png',
						}),
						expect.objectContaining({
							file_name: 'three.png',
						}),
					],
				}),
			]);
			await composerField(page).press('Enter');
			await expect(composerField(page)).toHaveValue('');
			// the text waited behind the files, so the server got them in order
			await expect
				.poll(() => upload.sendOrder)
				.toEqual([
					'document',
					'text: One more thing',
				]);
		});

		test('sends a document through File as a file card', async ({
			page,
			socket,
		}) => {
			await mockThread(page);
			const upload = await mockHeldUpload(page);
			await openChat(page, socket);

			await pickAttachments({
				page,
				kind: 'files',
				files: [
					{
						name: 'invoice.pdf',
						mimeType: 'application/pdf',
						buffer: Buffer.from('%PDF-1.4'),
					},
				],
			});
			const modal = page.locator('[data-test="chat-attach-modal"]');
			await expect(modal).toContainText('invoice.pdf');
			await modal.locator('[data-test="chat-attach-send"]').click();

			const card = page.locator('[data-test="chat-file-card"]').filter({
				hasText: 'invoice.pdf',
			});
			await expect(card).toBeVisible();
			await expect(
				card.locator('[data-test="chat-attachment-sending"]'),
			).toBeVisible();

			upload.release();

			await expect(
				card.locator('[data-test="chat-attachment-sending"]'),
			).toHaveCount(0);
			expect(upload.documentSends).toEqual([
				expect.objectContaining({
					documents: [
						expect.objectContaining({
							file_name: 'invoice.pdf',
							mime_type: 'application/pdf',
						}),
					],
				}),
			]);
			expect(upload.documentSends[0]).not.toHaveProperty('body');
		});

		test('cancelling the modal sends nothing and keeps the draft', async ({
			page,
			socket,
		}) => {
			await mockThread(page);
			const upload = await mockHeldUpload(page);
			await openChat(page, socket);

			await composerField(page).fill('Not yet');
			await pickAttachments({
				page,
				kind: 'media',
				files: [
					png('one.png'),
				],
			});
			await page.locator('[data-test="chat-attach-cancel"]').click();

			await expect(page.locator('[data-test="chat-attach-modal"]')).toHaveCount(
				0,
			);
			await expect(composerField(page)).toHaveValue('Not yet');
			// the upload is held, so a send would show up only as a started upload
			expect(upload.uploadRequests()).toBe(0);
		});
	});

	test.describe('snooze', () => {
		test('moves the open chat to Snoozed and keeps it open', async ({
			page,
			socket,
		}) => {
			await mockThread(page);
			const calls = await mockSnooze(page);
			await openChat(page, socket);

			const snooze = page.locator('.chat-history .chat-snooze-button');
			await expect(snooze).toBeVisible();
			await snooze.click();

			await expect(snooze).toHaveCount(0);
			// the button leaves at once (optimistic); the request follows
			await expect
				.poll(() => calls)
				.toEqual([
					'POST',
				]);
			await expect(page.locator('.chat-history')).toBeVisible();
			await expect(listTab(page, 'Snoozed').locator('.wt-badge')).toHaveText(
				'1',
			);
			await expect(page.locator('.chat-preview')).toHaveCount(0);
		});

		test('keeps the chat on Active when the backend refuses', async ({
			page,
			socket,
		}) => {
			await mockThread(page);
			await mockSnooze(page, 403);
			await openChat(page, socket);

			await page.locator('.chat-snooze-button').click();

			await expect(page.getByText("Couldn't snooze the chat")).toBeVisible();
			await expect(page.locator('.chat-snooze-button')).toBeVisible();
			await expect(page.locator('.chat-preview')).toHaveCount(1);
		});
	});

	// US_30.08: dividers, the scroll button's badge and "New messages"
	test.describe('new messages', () => {
		const clientMessage = (seq: number, body: string) => ({
			id: `live-${seq}`,
			thread_id: THREAD_ID,
			seq: String(seq),
			created_at: String(Date.now()),
			sender: CLIENT,
			body,
		});
		const unreadDivider = (page: Page) => page.locator('.chat-unread-divider');
		// a wheel, as an operator scrolls: a script's scrollTop does not count as
		// leaving the bottom while a freshly opened chat settles
		const wheelUp = async (page: Page) => {
			await page.locator('.chat-history__scroll').hover();
			await expect(async () => {
				await page.mouse.wheel(0, -2_000);
				await expect(page.locator('.scroll-to-bottom-btn')).toBeVisible({
					timeout: 500,
				});
			}).toPass({
				timeout: 10_000,
			});
		};
		const badge = (page: Page) => page.locator('.scroll-to-bottom-btn__badge');

		test('shows Yesterday above the messages of the day before', async ({
			page,
			socket,
		}) => {
			await mockThread(page, {
				history: [
					{
						id: 'msg-2',
						seq: '2',
						created_at: String(now - 60_000),
						sender: CLIENT,
						body: 'Still there?',
					},
					{
						id: 'msg-1',
						seq: '1',
						created_at: String(now - DAY),
						sender: CLIENT,
						body: 'Hello',
					},
				],
			});
			await openChat(page, socket);

			await expect(page.locator('.chat-date-divider')).toHaveText([
				'Yesterday',
				'Today',
			]);
		});

		test('opens at "New messages" with the unread below counted, and keeps it once read', async ({
			page,
			socket,
		}) => {
			// 40 messages, read up to 20: the client wrote the odd ones after it
			await mockThread(page, {
				history: textMessages(40),
				ownReadUpToSeq: '20',
			});
			await openChat(page, socket);

			const divider = unreadDivider(page);
			await expect(divider).toHaveText('New messages');
			await expect(divider).toBeInViewport();
			// the history opens at the divider, not at the bottom
			await expect(
				page.getByText('Message number 40', {
					exact: true,
				}),
			).not.toBeInViewport();
			await expect(badge(page)).toHaveText('10');

			// read at the bottom: the count goes, the divider stays (AC_30.08.03)
			await page.locator('.scroll-to-bottom-btn').getByRole('button').click();
			await expect(badge(page)).toHaveCount(0);
			await expect(divider).toHaveText('New messages');
		});

		test('counts a burst from the client while scrolled up, and marks where it starts', async ({
			page,
			socket,
		}) => {
			await mockThread(page, {
				history: textMessages(40),
			});
			await openChat(page, socket);
			await wheelUp(page);

			for (const seq of [
				41,
				42,
				43,
			]) {
				socket.sendChatEvent(
					'message_event',
					clientMessage(seq, `Burst ${seq}`),
				);
			}

			await expect(badge(page)).toHaveText('3');
			await expect(unreadDivider(page)).toHaveCount(1);
			await expect(
				page.locator(
					'.chat-history__item:has(.chat-unread-divider) + .chat-history__item',
				),
			).toContainText('Burst 41');

			await page.locator('.scroll-to-bottom-btn').getByRole('button').click();
			await expect(page.locator('.scroll-to-bottom-btn')).toHaveCount(0);
		});

		test('counts neither the operator’s own messages nor system notices', async ({
			page,
			socket,
		}) => {
			await mockThread(page, {
				history: textMessages(40),
			});
			await openChat(page, socket);
			await wheelUp(page);

			socket.sendChatEvent('message_event', {
				...clientMessage(41, ''),
				sender: AGENT,
				system: {
					type: 'transferred',
				},
			});
			await expect(page.locator('.chat-system-notice')).toHaveCount(1);
			await expect(page.locator('.scroll-to-bottom-btn')).toBeVisible();
			await expect(badge(page)).toHaveCount(0);

			socket.sendChatEvent('message_event', {
				...clientMessage(42, 'From me'),
				sender: AGENT,
			});
			await expect(
				page.locator('.chat-history').getByText('From me'),
			).toHaveCount(1);
			await expect(badge(page)).toHaveCount(0);
			await expect(unreadDivider(page)).toHaveCount(0);
		});

		test('drops "New messages" once the operator types', async ({
			page,
			socket,
		}) => {
			await mockThread(page, {
				history: textMessages(40),
			});
			await openChat(page, socket);
			await wheelUp(page);
			socket.sendChatEvent(
				'message_event',
				clientMessage(41, 'Are you there?'),
			);
			await expect(unreadDivider(page)).toHaveCount(1);

			await composerField(page).fill('Y');

			await expect(unreadDivider(page)).toHaveCount(0);
		});
	});
});
