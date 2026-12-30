import type { EngineRoutingOutboundCallCompact } from '@webitel/api-services/gen/models';

import type { TransferDialplanRow } from '../types/CallTransfer.types';

/**
 * @author Oleksandr Palonnyi
 * the generated model marks every field optional, `id` included. A row is
 * selected and transferred to by its id, so a dialplan without one is left out
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 * [WS-274](https://webitel.atlassian.net/browse/WS-274)
 */
export function toTransferDialplanRows(
	dialplans: EngineRoutingOutboundCallCompact[],
): TransferDialplanRow[] {
	return dialplans.flatMap(({ id, name, description }) =>
		id
			? [
					{
						id,
						name: name ?? '',
						description: description ?? '',
					},
				]
			: [],
	);
}
