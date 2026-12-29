import type { ThreadVariablesModel } from '../types/ChatSession.types';

/**
 * The thread wraps what was stored in a `{ "value": … }` envelope of its own, so
 * a variable set to `hello` reads back as `{ "value": "hello" }`. Peel exactly
 * that: an object whose only key is `value`. Anything with more in it is the
 * variable's own structure and stays whole.
 */
function unwrapEnvelope(value: unknown): unknown {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		return value;
	}
	const keys = Object.keys(value);
	return keys.length === 1 && keys[0] === 'value'
		? (
				value as {
					value: unknown;
				}
			).value
		: value;
}

/**
 * A thread's variables as plain key/value pairs: each entry's value without the
 * thread's bookkeeping (who set it and when) or its envelope.
 */
export function toThreadVariableValues(
	threadVariables: ThreadVariablesModel['variables'] | undefined,
): Record<string, unknown> {
	return Object.fromEntries(
		Object.entries(threadVariables ?? {}).map(([key, entry]) => [
			key,
			unwrapEnvelope(entry.value),
		]),
	);
}
