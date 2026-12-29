import type { Call, CallEventData, Client } from 'webitel-sdk';

type CallInternals = {
	callStore: Map<string, Call>;
	destroyCall(call: Call): void;
};

function endCall(call: Call) {
	// stops the call's media and marks it ended, as a `hangup` event would
	call.setHangup({
		event: 'hangup',
		timestamp: Date.now(),
		data: {},
	} as unknown as CallEventData);
}

function refreshCall({ call, fresh }: { call: Call; fresh: Call }) {
	if (fresh.hangupAt && !call.hangupAt) endCall(call);
	call.state = fresh.state;
	call.answeredAt = fresh.answeredAt;
	call.bridgedAt = fresh.bridgedAt;
	call.hangupAt = fresh.hangupAt;
	// the call may have been connected to someone else meanwhile
	if (fresh.from) call.from = fresh.from;
	if (fresh.to) call.to = fresh.to;
	if (fresh.variables) call.variables = fresh.variables;
	call.queue = fresh.queue;
	call.task = fresh.task;
	if (fresh.contact) call.contact = fresh.contact;
}

/**
 * Settles the calls known before a drop with the ones `subscribeCall()` has just
 * read. The SDK adds a new object for every call in the reply and leaves the
 * calls missing from it, though those ended while the socket was down.
 *
 * A call that goes on keeps its object: outbound attempts hold on to it, and it
 * carries what the reply does not, such as the mute.
 */
export function reconcileCalls({
	client,
	knownCalls,
}: {
	client: Client;
	knownCalls: Call[];
}) {
	const { callStore } = client as unknown as CallInternals;

	for (const call of knownCalls) {
		const current = callStore.get(call.id);
		if (!current) continue;

		if (current === call) {
			if (!call.hangupAt) endCall(call);
			(client as unknown as CallInternals).destroyCall(call);
			continue;
		}
		refreshCall({
			call,
			fresh: current,
		});
		callStore.set(call.id, call);
	}
}
