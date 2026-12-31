import type { Page } from '@playwright/test';

import {
	chatDistribute,
	chatTaskFrame,
	type MockedSocket,
	mockChatThread,
} from './fixtures/mocks';
import { expect, test } from './fixtures/test';

/**
 * The active chat's top bar: what it shows, ending the chat by closing its
 * task (ADR-0005), and the swap to the post-processing timer once the task
 * moves on.
 */

const THREAD = {
	id: 'e2e-thread-1',
	subject: 'Jane Doe',
};
const ATTEMPT_ID = 101;

/** Puts a bridged chat task in the feed and opens its window. */
async function openActiveChat(page: Page, socket: MockedSocket) {
	await mockChatThread(page, THREAD);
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
				threadId: THREAD.id,
				subject: THREAD.subject,
			}),
		}),
	);
	socket.send(
		'channel',
		chatTaskFrame('bridged', {
			attemptId: ATTEMPT_ID,
		}),
	);

	await page.locator('.chat-preview').click();
	await expect(page.locator('.chat-top-bar')).toBeVisible();
}

function startPostProcessing(socket: MockedSocket, timeoutInSec: number) {
	socket.send(
		'channel',
		chatTaskFrame('processing', {
			attemptId: ATTEMPT_ID,
			processing: {
				sec: 60,
				timeout: Date.now() + timeoutInSec * 1000,
				renewal_sec: 10,
				processing_prolongation: {
					remaining_prolongations: 2,
					prolongation_sec: 30,
				},
			},
		}),
	);
}

/** Puts an offered, not yet accepted chat in the feed and opens its window. */
async function openOfferedChat(page: Page, socket: MockedSocket) {
	await mockChatThread(page, THREAD);
	await page.goto('chats');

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
				threadId: THREAD.id,
				subject: THREAD.subject,
			}),
		}),
	);
	socket.send(
		'channel',
		chatTaskFrame('offering', {
			attemptId: ATTEMPT_ID,
		}),
	);

	// the card's body, not its buttons (AC_06.01.04)
	await page.locator('.offer-card').click({
		position: {
			x: 20,
			y: 20,
		},
	});
	await expect(page.locator('.chat-top-bar')).toBeVisible();
}

const endButton = (page: Page) =>
	page.getByRole('button', {
		name: 'End chat',
	});

const transferButton = (page: Page) =>
	page.getByRole('button', {
		name: 'Transfer chat',
	});

test.describe('chat top bar', () => {
	test.beforeEach(() => {
		test.setTimeout(60_000);
	});

	test('shows the client and the queue the chat came from', async ({
		page,
		socket,
	}) => {
		await openActiveChat(page, socket);

		const bar = page.locator('.chat-top-bar');
		await expect(bar).toContainText('jane_doe');
		await expect(bar).toContainText('Chat support');
	});

	test('offers accept and decline while the chat is only an offer (AC_06.01.04)', async ({
		page,
		socket,
	}) => {
		await openOfferedChat(page, socket);

		const bar = page.locator('.chat-top-bar');
		await expect(bar).toContainText('jane_doe');
		await expect(bar).toContainText('Chat support');
		await expect(
			bar.getByRole('button', {
				name: 'Accept',
			}),
		).toBeVisible();
		await expect(
			bar.getByRole('button', {
				name: 'Decline',
			}),
		).toBeVisible();
		await expect(endButton(page)).toHaveCount(0);
	});

	test('lets an active chat be transferred (AC_06.04.01)', async ({
		page,
		socket,
	}) => {
		await openActiveChat(page, socket);

		await expect(transferButton(page)).toBeEnabled();
	});

	test('disables transfer once post-processing starts', async ({
		page,
		socket,
	}) => {
		await openActiveChat(page, socket);

		startPostProcessing(socket, 59);

		await expect(transferButton(page)).toBeDisabled();
	});

	test('ends the chat by closing its task, once confirmed (WS-247)', async ({
		page,
		socket,
	}) => {
		const closeRequests = () =>
			socket.requests.filter(
				(request) => request.action === 'cc_agent_task_close',
			);
		await openActiveChat(page, socket);

		await endButton(page).click();
		const popup = page.locator('.wt-popup', {
			hasText: 'Are you sure you want to close active chat?',
		});
		await expect(popup).toBeVisible();
		expect(closeRequests()).toHaveLength(0);

		await popup
			.getByRole('button', {
				name: 'Close chat',
			})
			.click();

		await expect.poll(() => closeRequests()).toHaveLength(1);
		expect(closeRequests()[0]).toMatchObject({
			data: {
				attempt_id: ATTEMPT_ID,
			},
		});
	});

	test('swaps ending for the countdown once post-processing starts', async ({
		page,
		socket,
	}) => {
		await openActiveChat(page, socket);
		await expect(endButton(page)).toBeVisible();

		startPostProcessing(socket, 59);

		const timer = page.locator('.post-processing-timer');
		await expect(timer).toContainText(/00:[0-5]\d/);
		await expect(endButton(page)).toHaveCount(0);
		await expect(timer.locator('.post-processing-timer__time')).toHaveClass(
			/--success/,
		);
	});

	test('turns the countdown red and opens renewal near the deadline', async ({
		page,
		socket,
	}) => {
		await openActiveChat(page, socket);

		// 6s of 60s left: under a third, and inside the 10s renewal window
		startPostProcessing(socket, 6);

		const time = page.locator('.post-processing-timer__time');
		await expect(time).toHaveClass(/--error/);

		await page
			.locator('.post-processing-timer')
			.getByRole('button', {
				name: 'Extend post-processing',
			})
			.click();

		await expect
			.poll(() =>
				socket.requests.find((request) => request.action === 'cc_renewal'),
			)
			.toMatchObject({
				data: {
					attempt_id: ATTEMPT_ID,
					renewal_sec: 30,
				},
			});
	});
});
