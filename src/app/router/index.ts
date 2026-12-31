import { WtApplication } from '@webitel/ui-sdk/enums';
import { defineComponent } from 'vue';
import {
	createRouter,
	createWebHistory,
	type NavigationGuard,
	type RouteRecordRaw,
} from 'vue-router';
import TheCallWorkspace from '../../ui/pages/modules/calls/components/the-call-workspace.vue';
import { CallsPageTab } from '../../ui/pages/modules/calls/enums/CallsPageTab.enum';
import { CallsRouteName } from '../../ui/pages/modules/calls/enums/CallsRouteName.enum';
import TheCallsPage from '../../ui/pages/modules/calls/the-calls-page.vue';
import TheChatWindow from '../../ui/pages/modules/chats/components/the-chat-window.vue';
import TheChatsAside from '../../ui/pages/modules/chats/components/the-chats-aside.vue';
import TheChatsWorkspace from '../../ui/pages/modules/chats/components/the-chats-workspace.vue';
import { ChatsPageTab } from '../../ui/pages/modules/chats/enums/ChatsPageTab.enum';
import { ChatsRouteName } from '../../ui/pages/modules/chats/enums/ChatsRouteName.enum';
import TheChatsPage from '../../ui/pages/modules/chats/the-chats-page.vue';
import { ContactsPageTab } from '../../ui/pages/modules/contacts/enums/ContactsPageTab.enum';
import TheContactsPage from '../../ui/pages/modules/contacts/the-contacts-page.vue';
import { HistoryPageTab } from '../../ui/pages/modules/history/enums/HistoryPageTab.enum';
import TheHistoryPage from '../../ui/pages/modules/history/the-history-page.vue';
import { HomeRouteName } from '../../ui/pages/modules/home/enums/HomeRouteName.enum';
import TheHomePage from '../../ui/pages/modules/home/the-home-page.vue';
import TheTasksWorkspace from '../../ui/pages/modules/tasks/components/the-tasks-workspace.vue';
import AgentWorkspace from '../components/the-agent-workspace.vue';
import { createAuthGuard } from './authGuard';

// Contacts tabs render entirely inside TheContactsPage (no <router-view>),
// so these child routes only need to exist for route.name matching/navigation.
const NoopRouteComponent = defineComponent({
	render: () => null,
});

const routes: RouteRecordRaw[] = [
	{
		path: '/',
		name: 'workspace',
		component: AgentWorkspace,
		meta: {
			WtApplication: WtApplication.Agent,
		},
		children: [
			{
				path: '',
				name: HomeRouteName.Home,
				component: TheHomePage,
			},
			{
				path: '/calls',
				component: TheCallsPage,
				children: [
					{
						path: '',
						name: CallsPageTab.Missed,
						component: NoopRouteComponent,
					},
					{
						path: 'self-assigned',
						name: CallsPageTab.SelfAssigned,
						component: NoopRouteComponent,
					},
					{
						path: 'offline',
						name: CallsPageTab.Offline,
						component: NoopRouteComponent,
					},
				],
			},
			{
				path: '/calls/:callId',
				name: CallsRouteName.CallWindow,
				component: TheCallWorkspace,
			},
			{
				path: '/chats',
				components: {
					default: TheChatsWorkspace,
					aside: TheChatsAside,
				},
				children: [
					{
						path: '',
						component: TheChatsPage,
						children: [
							{
								path: '',
								name: ChatsPageTab.Active,
								component: NoopRouteComponent,
							},
							{
								path: 'closed',
								name: ChatsPageTab.Closed,
								component: NoopRouteComponent,
							},
						],
					},
					{
						path: ':threadId',
						name: ChatsRouteName.ChatWindow,
						component: TheChatWindow,
					},
				],
			},
			{
				path: '/tasks',
				name: 'tasks',
				component: TheTasksWorkspace,
			},
			{
				path: '/contacts',
				component: TheContactsPage,
				children: [
					{
						path: '',
						name: ContactsPageTab.Contacts,
						component: NoopRouteComponent,
					},
					{
						path: 'users',
						name: ContactsPageTab.Users,
						component: NoopRouteComponent,
					},
				],
			},
			{
				path: '/history',
				component: TheHistoryPage,
				children: [
					{
						path: '',
						name: HistoryPageTab.Calls,
						component: NoopRouteComponent,
					},
				],
			},
		],
	},
];

export let router = null;

export const initRouter = async ({
	beforeEach,
	onUnauthorized,
}: {
	beforeEach: NavigationGuard[];
	onUnauthorized: () => void;
}) => {
	router = createRouter({
		history: createWebHistory(import.meta.env.BASE_URL),
		routes,
		scrollBehavior() {
			return {
				left: 0,
				top: 0,
			};
		},
	});

	router.beforeEach(
		createAuthGuard({
			onUnauthorized,
		}),
	);

	beforeEach.forEach((guard) => {
		router.beforeEach(guard);
	});

	return router;
};
