/** A request the server can no longer answer: its connection is gone. */
export class ConnectionLostError extends Error {
	constructor(message = 'connection lost') {
		super(message);
		this.name = 'ConnectionLostError';
	}
}

/**
 * The server's own "no" to the token, as opposed to a connection that failed.
 * The SDK rejects `auth()` with the `error` object of the reply as it is:
 * `{ id: 'app.session.unauthenticated', status: 'Unauthorized', code: 401 }`.
 */
export function isUnauthorizedError(err: unknown): boolean {
	return (
		(
			err as {
				code?: number;
			} | null
		)?.code === 401
	);
}
