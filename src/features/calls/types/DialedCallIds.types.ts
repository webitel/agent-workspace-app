/**
 * @author Oleksandr Palonnyi
 * The id of the call a dial placed; exactly one field is set. With a web phone it is the
 * phone's session id (`sipId`), known before the call rings; without one, the platform call
 * id (`callId`), known only once the agent's own device answers
 * [WS-155](https://webitel.atlassian.net/browse/WS-155) [NWS][FE] Відкривати плажку активного дзвінка в розгорнутому стані після прийняття вихідного дзвінка
 */
export interface DialedCallIds {
	callId?: string;
	sipId?: string;
}
