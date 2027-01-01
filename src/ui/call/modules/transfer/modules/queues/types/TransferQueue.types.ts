export interface TransferQueueRow {
	id: string;
	name: string;
	description: string;
}

/**
 * @author Oleksandr Palonnyi
 * the part of a queue the Queues tab reads, so the module does not depend on
 * the shape of the API model
 * [WS-95](https://webitel.atlassian.net/browse/WS-95)
 */
export interface TransferQueueSource {
	id: string;
	name?: string;
	description?: string;
}
