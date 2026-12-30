import { reactive, toRaw } from 'vue';
import { Agent, type Client, Task } from 'webitel-sdk';

type AgentSession = ConstructorParameters<typeof Agent>[1];
type Distribute = ConstructorParameters<typeof Task>[2];
type Form = NonNullable<Task['form']>;

/** An item of the `cc_agent_tasks` reply; the SDK does not type it. */
type ActiveTask = Distribute & {
	state: string;
	form?: Form | null;
	bridged_at?: number;
	leaving_at?: number;
	processing_sec?: number;
	processing_timeout_at?: number;
	processing_renewal_sec?: number;
	processing_autosave?: boolean;
};

type FormElements = {
	id?: string;
	actions?: {
		id?: string;
	}[];
	body?: {
		id?: string;
	}[];
};

/** Two steps of a schema may carry the same form id, so the fields count too. */
function isSameForm(a: Form, b: Form): boolean {
	const signature = (form: Form) => {
		const { id, actions, body } = form as FormElements;
		return JSON.stringify([
			id,
			body?.map((element) => element.id),
			actions?.map((action) => action.id),
		]);
	};
	return signature(a) === signature(b);
}

function applyProgress({ task, item }: { task: Task; item: ActiveTask }) {
	if (task.state !== item.state) {
		task.setState(item.state);
		task.lastStatusChange = Date.now();
	}
	if (item.bridged_at) {
		task.bridgedAt ||= item.bridged_at;
		task.answeredAt ||= item.bridged_at;
	}
	if (!item.leaving_at) return;

	task.closedAt = item.leaving_at;
	if (!item.processing_sec) return;

	const startedAt = task.startProcessingAt || item.leaving_at;
	// the SDK takes the total time only while the start is not set yet
	task.setProcessing(item.leaving_at, {
		// keeps what the reply does not carry, such as the prolongations left
		...task._processing,
		sec: item.processing_sec,
		timeout: item.processing_timeout_at || null,
		renewal_sec: item.processing_renewal_sec || 0,
		autosave: item.processing_autosave || false,
	});
	task.startProcessingAt = startedAt;
}

/** Builds a task the way the SDK's own `agentSession()` does. */
// KNOWN-ISSUE(KI-77, WS-258): the SDK cannot read the session again
function createTask({
	client,
	item,
}: {
	client: Client;
	item: ActiveTask;
}): Task {
	const task = new Task(
		client,
		{
			status: item.status,
			timestamp: Date.now(),
			channel: item.channel,
			attempt_id: item.attempt_id,
		},
		item,
	);
	task.postProcessData = {};
	applyProgress({
		task,
		item,
	});
	task.form = item.form || null;
	return task;
}

/**
 * What the agent typed lives on `task.form` (ADR-0004), so the form is replaced
 * only when the server has moved on to another one.
 */
function refreshTask({ task, item }: { task: Task; item: ActiveTask }) {
	applyProgress({
		task,
		item,
	});
	if (!item.form) {
		task.form = null;
	} else if (!task.form || !isSameForm(task.form, item.form)) {
		task.setForm(item.form);
	}
}

/**
 * Reads the agent's status and tasks again after a reconnect. The SDK cannot:
 * its `agentSession()` returns the agent it already has.
 *
 * `cli.agent` is swapped once, when everything is ready. Were its tasks to
 * vanish for a moment, their processing stores and chat sessions would be
 * disposed. A task the agent still has keeps its instance for the same reason.
 */
export async function refreshAgentSession(client: Client): Promise<void> {
	const session = (await client.request('cc_agent_session')) as AgentSession;
	const knownIds = new Set(client.agent.task.keys());
	const { items } = (await client.agentActiveTasks(session.agent_id)) as {
		items?: ActiveTask[];
	};

	const agent = new Agent(client, session);
	const currentTasks = client.agent.task;
	// a retry comes after the calls were read, and those bring their own tasks
	const callTasks = new Map(
		client.allCall().flatMap(({ task }) =>
			task
				? [
						[
							task.id,
							task,
						] as const,
					]
				: [],
		),
	);

	for (const item of items ?? []) {
		const task =
			currentTasks.get(item.attempt_id) ?? callTasks.get(item.attempt_id);
		if (task) {
			refreshTask({
				task,
				item,
			});
			agent.task.set(task.id, toRaw(task));
			continue;
		}
		// the task ended while the reply was on its way
		if (knownIds.has(item.attempt_id)) continue;

		const newTask = createTask({
			client,
			item,
		});
		agent.task.set(newTask.id, newTask);
	}

	// distributed while the reply was on its way, so the reply may not have it
	for (const [id, task] of currentTasks) {
		if (!knownIds.has(id)) agent.task.set(id, toRaw(task));
	}

	client.agent = reactive(agent) as Agent;
}
