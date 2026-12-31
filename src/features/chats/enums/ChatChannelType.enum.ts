import { WebitelImApiGatewayV1ThreadChannelType } from '@webitel/api-services/gen/models';

// The type of the channel a chat comes through, as the IM backend's generated
// enum names it. Not `ChannelType` of `@webitel/api-services/enums`: that one
// is the kind of communication (call, chat, task).
export const ChatChannelType = WebitelImApiGatewayV1ThreadChannelType;

export type ChatChannelType = WebitelImApiGatewayV1ThreadChannelType;
