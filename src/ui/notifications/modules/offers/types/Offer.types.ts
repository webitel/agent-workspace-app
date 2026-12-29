import type { MaybeRefOrGetter } from 'vue';

/**
 * Channel-neutral contract between the domain stores (calls, chats) and this
 * module. Producers map their SDK objects onto it; nothing here knows about
 * `webitel-sdk` or `@webitel/chat-web-sdk`, which is what keeps the offer card
 * shared between WS-32 (call offer) and WS-19 (chat offer).
 */

export const OfferKind = {
	Call: 'call',
	Chat: 'chat',
} as const;

export type OfferKind = (typeof OfferKind)[keyof typeof OfferKind];

/** What the agent can do with an offer; also the in-flight marker's value. */
export type OfferAction = 'accept' | 'decline';

/** A secondary line rendered as `${label}: ${value}` — `Channel:`, `Queue:`, a variable. */
export interface OfferSource {
	label: string;
	value: string;
	/** The wt-icon drawn before the label; a chat's gateway carries its logo. */
	icon?: string;
}

export interface OfferCardContent {
	kind: OfferKind;
	/** Contact/member/schema name. Undefined renders as "Unknown contact" + N/A avatar. */
	name?: string;
	/**
	 * How many *further* contacts matched, beyond the one named above. Contact
	 * identification can return none, one or several, and the design shows the
	 * remainder as a `+N` chip next to the name.
	 *
	 * Optional because nothing on the wire carries the count yet — asked for on
	 * WS-16. Absent renders no chip, which reads the same as "exactly one match".
	 */
	// KNOWN-ISSUE(KI-3, WS-16): no payload carries the `+N` count
	additionalContacts?: number;
	/** Masked phone number (calls) or username (chats). */
	identifier?: string;
	/** Gateway name — chats only, shown beside the username. */
	source?: OfferSource;
	/** Queue the offer came through; heads the variables block. */
	queueName?: string;
	/**
	 * Variables passed on the schema (AC_06.01.01), display-ready. Chats fill
	 * them with every task variable, calls with every call variable (the set
	 * the call's Info tab shows); narrowing that down is the Flow setting of
	 * US_06.02 (WS-66 / WS-67). Absent renders no variables.
	 */
	variables?: OfferSource[];
	/** Last customer message — chats only. */
	body?: string;
	/**
	 * Epoch ms the offer reached the agent; the time to accept counts down from
	 * here (AC_14.01.04, AC_06.01.05). Optional because not every offer has a
	 * deadline, and a wrong one is worse than none — the block is hidden instead.
	 */
	offeredAt?: number;
	/**
	 * The team's Call or Chat accept timeout in seconds: where the countdown
	 * starts and the line's denominator. Undefined means no deadline, and hides
	 * the block.
	 */
	acceptTimeoutSec?: number;
}

export interface Offer {
	/** Call id / chat task id. Also the OS notification tag. */
	id: string;
	/**
	 * Kept as a ref, never a snapshot: the content tracks the live SDK entity so
	 * the card updates in place. Callers must not spread it.
	 */
	content: MaybeRefOrGetter<OfferCardContent>;
	/**
	 * Awaited by the store, which keeps the card up until the producer settles
	 * and leaves it in place when the producer rejects. Returning nothing is
	 * fine; the return value is never read, only awaited.
	 */
	onAccept: () => unknown;
	onDecline: () => unknown;
	/**
	 * Read while rendering, so it may depend on reactive state. A hidden offer
	 * stays live — it still rings and still notifies the OS — and its card comes
	 * back as soon as this turns false again.
	 */
	isHidden?: () => boolean;
	/** Chats open the conversation when the card body is clicked (AC_06.01.04). */
	onBodyClick?: () => void;
}
