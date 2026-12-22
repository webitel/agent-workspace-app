import { CallDirection, DeviceNotAllowPermissionError } from 'webitel-sdk';

export default {
	ui: {
		header: {
			sip: 'SIP',
			dnd: {
				label: 'DnD',
				tooltip: 'Вы будете получать звонки только из очередей',
			},
		},
		chatPreview: {
			onlyUnread: 'Только непрочитанные чаты',
		},
		chatList: {
			tabs: {
				active: 'Активные',
				snoozed: 'Отложенные',
			},
			snooze: {
				action: 'Отложить',
				error: 'Не удалось отложить чат',
			},
		},
		notifications: {
			offer: {
				title: {
					call: 'Запрос входящего звонка',
					chat: 'Запрос входящего чата',
				},
				channel: 'Канал',
				timeToAccept: 'Время на принятие',
				accept: 'Принять',
				decline: 'Отклонить',
			},
			flows: {
				runFlowSuccess: 'Схема успешно запущена',
				runFlowError: 'Не удалось запустить схему',
			},
			connectionQuality: {
				low: 'Во время звонка было обнаружено низкое качество сети',
				medium: 'Во время звонка были обнаружены задержки в сети',
			},
		},
		reusable: {
			run: 'Запустить',
			nothingToShowHere: 'Здесь ничего нет',
			started: 'Начато',
			startedAt: 'Начало',
			endedAt: 'Завершено',
			username: 'Имя пользователя',
			message: 'Сообщение',
			phoneNumber: 'Номер телефона',
			waitTime: 'Время ожидания',
			select: 'Выбрать',
			unknownContact: 'Неизвестный контакт',
			info: 'Информация',
			interactions: 'Взаимодействия',
			moreCount: '+ еще {count}',
		},
		numpad: {
			call: 'Позвонить',
		},
		processing: {
			postProcessing: {
				title: 'Пост-обработка',
				extend: 'Продлить пост-обработку',
				extensionsLeft: 'Осталось продлений: {count}',
			},
			reporting: {
				isSuccess: 'Была ли задача успешной?',
				nextDistributeAtTitle: 'Запланировать следующую задачу?',
				nextDistributeAt: 'Время следующей задачи',
			},
		},
		variables: {
			empty: 'Переменных нет',
			loadError: 'Не удалось загрузить переменные',
		},
		sidebar: {
			contact: {
				selectContact: {
					title: 'Выберите контакт',
					text: 'Выберите запись из списка истории, чтобы увидеть данные контакта',
				},
				selectOrCreateContact: {
					title: 'Выберите контакт или создайте новый',
					text: 'Выберите контакт из списка для просмотра деталей или создайте новый.',
				},
				createContact: 'Создать контакт',
				addContacts: 'Добавить контакты',
				profile: 'Профиль',
				groups: 'Группы',
				attributes: 'Атрибуты',
				noAttributes: 'Пользовательские переменные не заданы',
				communicationOptions: 'Способы связи',
				// TECH-DEBT(TD-19): no plural rules
				contactPosition: 'Контакт {current} из {count}',
				search: {
					title: 'Поиск контакта',
					noResults: 'Результатов не найдено',
					modes: {
						name: 'Имя',
						destination: 'Номер или email',
						variables: 'Атрибут',
					},
				},
			},
		},
		pages: {
			calls: {
				pageTabs: {
					missed: 'Пропущенные',
					offline: 'Оффлайн',
					selfAssigned: 'Самостоятельно назначенные',
				},
				searchByNumber: 'Поиск по номеру',
				tabs: {
					iframe: 'iFrame',
				},
			},
			chats: {
				pageTabs: {
					closed: 'Закрытые',
				},
				tabs: {
					iframe: 'Iframe',
				},
				topBar: {
					pin: 'Закрепить чат',
					transfer: 'Перевести чат',
					end: 'Завершить чат',
				},
				endPopup: {
					title: 'Подтвердите действие',
					message: 'Вы уверены, что хотите закрыть активный чат?',
				},
				transfer: {
					bots: 'Боты',
					submit: 'Перевести',
				},
				closed: {
					notFound: 'Чат не найден',
					loadError: 'Не удалось загрузить чат',
					retry: 'Попробовать ещё раз',
					taskVariablesUnavailable:
						'Переменные контакт-центра недоступны для закрытых чатов',
				},
			},
			history: {
				tabs: {
					calls: 'Звонки',
				},
				calls: {
					table: {
						mos: 'MOS',
					},
					recordings: {
						unavailable: 'Запись недоступна',
						playAudio: 'Воспроизвести аудио',
						playVideo: 'Воспроизвести видео',
					},
					actions: {
						showCallInfo: 'Показать информацию',
					},
					callInfo: {
						title: 'Информация',
						agentDescription: 'Комментарий оператора',
					},
				},
			},
			contacts: {
				phones: {
					call: 'Позвонить на {number}',
					noPhone: 'Нет телефона',
				},
				chats: {
					noChat: 'Нет чата',
				},
				emails: {
					noEmail: 'Нет email',
				},
				groups: {
					noGroup: 'Нет группы',
				},
			},
		},
		call: {
			ringing: 'Вызов',
			activeCall: {
				inCall: 'В разговоре',
				onHold: 'На удержании',
				hungUp: 'Завершён',
				actions: {
					numpad: 'Клавиатура',
					mute: 'Выключить микрофон',
					hold: 'Удержание',
					camera: 'Камера',
					transfer: 'Переадресация',
					bridge: 'Соединить звонки',
					hangup: 'Завершить звонок',
					openFullView: 'Открыть полный вид',
				},
			},
			bridge: {
				title: 'Соединение звонков',
				connect: 'Соединить',
			},
			transfer: {
				title: 'Перевод звонка',
				emptyList: 'Ничего не найдено',
				columns: {
					name: 'Имя',
				},
				phoneLabel: 'Перевести на номер',
				phonePlaceholder: 'Введите номер телефона',
				modes: {
					blind: 'Слепой',
					consult: 'Консультативный',
				},
			},
			outboundCall: {
				noAnswer: 'Нет ответа',
				noAnswerDescription: 'Телефон получателя не ответил на запрос.',
				retryCall: 'Повторить звонок',
				backToDialpad: 'Вернуться к набору номера',
			},
			direction: {
				[CallDirection.Inbound]: 'Входящий вызов',
				[CallDirection.Outbound]: 'Исходящий вызов',
			},
		},
	},
	error: {
		calls: {
			outboundCallFailed: 'Не удалось совершить звонок. Попробуйте ещё раз.',
			holdToggleFailed:
				'Не удалось поставить звонок на удержание или снять с него. Попробуйте ещё раз.',
			dtmfFailed: 'Не удалось отправить цифру. Попробуйте ещё раз.',
			transferFailed: 'Не удалось перевести звонок. Попробуйте ещё раз.',
			bridgeFailed: 'Не удалось соединить звонки. Попробуйте ещё раз.',
		},
		chats: {
			transferFailed: 'Не удалось перевести чат. Попробуйте ещё раз.',
		},
		websocket: {
			[DeviceNotAllowPermissionError.id]:
				'Нет доступа к микрофону. Невозможно выполнить действие.',
		},
	},
};
