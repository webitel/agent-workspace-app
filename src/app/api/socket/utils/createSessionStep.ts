import { ConnectionLostError } from './connectionErrors';
import { createReconnector } from './reconnector';

const MAX_RETRY_DELAY = 15000;

/**
 * One part of the setup every connection needs (ADR-0044). It can fail while the
 * socket is up, for example when the service behind it starts later than the
 * socket server, so it is tried again until it goes through.
 *
 * Only a step that has worked on this page is repeated. One that never did may be
 * refused for good: a user without an agent, a missing permission.
 */
export function createSessionStep({
	name,
	request,
}: {
	name: string;
	request: () => Promise<void>;
}) {
	let hasSucceeded = false;

	const retrier = createReconnector(attempt, {
		maxDelay: MAX_RETRY_DELAY,
	});

	async function attempt() {
		try {
			await request();
			hasSucceeded = true;
		} catch (err) {
			// the next connection runs the step itself
			if (err instanceof ConnectionLostError) return;

			console.warn(`[session] ${name} failed`, err);
			if (hasSucceeded) throw err;
		}
	}

	/** Never rejects: a failed step does not hold back the others. */
	async function run() {
		retrier.cancel();
		try {
			await attempt();
		} catch {
			retrier.schedule();
		}
	}

	return {
		run,
	};
}
