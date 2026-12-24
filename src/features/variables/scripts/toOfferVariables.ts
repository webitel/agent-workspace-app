import type { OfferSource } from '../../../ui/notifications/modules/offers/types/Offer.types';
import { formatVariableValue } from './formatVariableValue';

/**
 * Turns a source's key/value map into the offer card's variable lines, in the
 * map's own order. None is no variables block at all (AC_06.01.06), so an
 * empty map gives `undefined`, not `[]`.
 */
export function toOfferVariables(
	variables: Record<string, unknown> | undefined,
): OfferSource[] | undefined {
	const lines = Object.entries(variables ?? {}).map(([key, value]) => ({
		label: key,
		value: formatVariableValue(value),
	}));
	return lines.length ? lines : undefined;
}
