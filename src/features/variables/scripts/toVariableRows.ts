import type { VariableRow } from '../types/Variables.types';
import { formatVariableValue } from './formatVariableValue';

/**
 * Turns one source's key/value map into table rows, in the map's own order.
 * `source` says whose variables they are and prefixes the row ids (`call:Language`).
 */
export function toVariableRows(
	variables: Record<string, unknown> | undefined,
	source: string,
): VariableRow[] {
	return Object.entries(variables ?? {}).map(([key, value]) => ({
		id: `${source}:${key}`,
		key,
		value: formatVariableValue(value),
	}));
}
