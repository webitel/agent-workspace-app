import { CallDirection, DeviceNotAllowPermissionError } from 'webitel-sdk';

export default {
	ui: {
		header: {
			sip: 'SIP',
			dnd: {
				label: 'DnD',
				tooltip: 'Recibirás llamadas solo de las colas',
			},
		},
		chatPreview: {
			onlyUnread: 'Solo chats no leídos',
		},
		chatList: {
			tabs: {
				active: 'Activos',
				snoozed: 'Pospuestos',
			},
			snooze: {
				action: 'Posponer',
				error: 'No se pudo posponer el chat',
			},
		},
		notifications: {
			offer: {
				title: {
					call: 'Solicitud de llamada entrante',
					chat: 'Solicitud de chat entrante',
				},
				channel: 'Canal',
				timeToAccept: 'Tiempo para aceptar',
				accept: 'Aceptar',
				decline: 'Rechazar',
			},
			flows: {
				runFlowSuccess: 'Esquema lanzado con éxito',
				runFlowError: 'Error al ejecutar el esquema',
			},
			connectionQuality: {
				low: 'Se detectó una baja calidad de red durante la llamada',
				medium: 'Se detectaron retrasos de red durante la llamada',
			},
		},
		reusable: {
			run: 'Ejecutar',
			nothingToShowHere: 'Aquí no hay nada que mostrar',
			started: 'Iniciado',
			startedAt: 'Hora de inicio',
			endedAt: 'Hora de finalización',
			username: 'Nombre de usuario',
			message: 'Mensaje',
			phoneNumber: 'Número de teléfono',
			waitTime: 'Tiempo de espera',
			select: 'Seleccionar',
			unknownContact: 'Contacto desconocido',
			info: 'Información',
			interactions: 'Interacciones',
			moreCount: '+ {count} más',
		},
		numpad: {
			call: 'Llamar',
		},
		processing: {
			postProcessing: {
				title: 'Posprocesamiento',
				extend: 'Ampliar el posprocesamiento',
				extensionsLeft: 'Ampliaciones restantes: {count}',
			},
			reporting: {
				isSuccess: '¿Fue exitosa esta tarea?',
				nextDistributeAtTitle: '¿Programar próxima tarea?',
				nextDistributeAt: 'Hora de la próxima tarea',
			},
		},
		variables: {
			empty: 'Sin variables',
			loadError: 'No se pudieron cargar las variables',
		},
		sidebar: {
			contact: {
				selectContact: {
					title: 'Selecciona un contacto',
					text: 'Elige un registro de la lista del historial para ver los detalles del contacto',
				},
				selectOrCreateContact: {
					title: 'Selecciona un contacto o crea uno',
					text: 'Elige un contacto de la lista para ver sus detalles o crea uno nuevo.',
				},
				createContact: 'Crear un contacto',
				addContacts: 'Añadir contactos',
				profile: 'Perfil',
				groups: 'Grupos',
				attributes: 'Atributos',
				noAttributes: 'No hay variables personalizadas definidas',
				communicationOptions: 'Opciones de comunicación',
				contactPosition: '{current} de {count} contactos',
				search: {
					title: 'Buscar contacto',
					noResults: 'No se encontraron resultados',
					modes: {
						name: 'Nombre',
						destination: 'Destino',
						variables: 'Atributo',
					},
				},
			},
		},
		pages: {
			calls: {
				pageTabs: {
					missed: 'Perdidas',
					offline: 'Fuera de línea',
					selfAssigned: 'Autoasignadas',
				},
				searchByNumber: 'Buscar por número',
				tabs: {
					iframe: 'iFrame',
				},
			},
			chats: {
				pageTabs: {
					closed: 'Cerrados',
				},
				tabs: {
					iframe: 'Iframe',
				},
				topBar: {
					pin: 'Anclar chat',
					transfer: 'Transferir chat',
					end: 'Finalizar chat',
				},
				endPopup: {
					title: 'Confirmar acción',
					message: '¿Está seguro de que desea cerrar el chat activo?',
				},
				transfer: {
					bots: 'Bots',
					submit: 'Transferir',
				},
				closed: {
					notFound: 'Chat no encontrado',
					loadError: 'No se pudo cargar el chat',
					retry: 'Intentar de nuevo',
					taskVariablesUnavailable:
						'Las variables del centro de contacto no están disponibles para los chats cerrados',
				},
			},
			history: {
				tabs: {
					calls: 'Llamadas',
				},
				calls: {
					table: {
						mos: 'MOS',
					},
					recordings: {
						unavailable: 'Grabación no disponible',
						playAudio: 'Reproducir audio',
						playVideo: 'Reproducir vídeo',
					},
					actions: {
						showCallInfo: 'Mostrar información',
					},
					callInfo: {
						title: 'Información',
						agentDescription: 'Comentario del agente',
					},
				},
			},
			contacts: {
				phones: {
					call: 'Llamar al {number}',
					noPhone: 'Sin teléfono',
				},
				chats: {
					noChat: 'Sin chat',
				},
				emails: {
					noEmail: 'Sin correo electrónico',
				},
				groups: {
					noGroup: 'Sin grupo',
				},
			},
		},
		call: {
			ringing: 'Sonando',
			activeCall: {
				inCall: 'En llamada',
				onHold: 'En espera',
				hungUp: 'Finalizada',
				actions: {
					numpad: 'Teclado',
					mute: 'Silenciar',
					hold: 'Poner en espera',
					camera: 'Cámara',
					transfer: 'Transferir',
					bridge: 'Conectar llamadas',
					hangup: 'Finalizar llamada',
					openFullView: 'Abrir vista completa',
				},
			},
			bridge: {
				title: 'Conectar llamadas',
				connect: 'Conectar',
			},
			transfer: {
				title: 'Transferir llamada',
				emptyList: 'No se encontró nada',
				columns: {
					name: 'Nombre',
				},
				phoneLabel: 'Transferir al número',
				phonePlaceholder: 'Introduzca el número de teléfono',
				modes: {
					blind: 'Ciega',
					consult: 'Con consulta',
				},
			},
			outboundCall: {
				noAnswer: 'Sin respuesta',
				noAnswerDescription:
					'El teléfono del destinatario no respondió a la llamada.',
				retryCall: 'Reintentar llamada',
				backToDialpad: 'Volver al teclado',
			},
			direction: {
				[CallDirection.Inbound]: 'Llamada entrante',
				[CallDirection.Outbound]: 'Llamada saliente',
			},
		},
	},
	error: {
		calls: {
			outboundCallFailed: 'No se pudo realizar la llamada. Inténtalo de nuevo.',
			holdToggleFailed:
				'No se pudo poner la llamada en espera ni reanudarla. Inténtalo de nuevo.',
			dtmfFailed: 'No se pudo enviar el dígito. Inténtalo de nuevo.',
			transferFailed: 'No se pudo transferir la llamada. Inténtalo de nuevo.',
			bridgeFailed: 'No se pudieron conectar las llamadas. Inténtalo de nuevo.',
		},
		chats: {
			transferFailed: 'No se pudo transferir el chat. Inténtalo de nuevo.',
		},
		websocket: {
			[DeviceNotAllowPermissionError.id]:
				'Acceso al micrófono denegado. No se puede realizar la acción.',
		},
	},
};
