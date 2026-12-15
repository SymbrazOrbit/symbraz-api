import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Conversation } from './entities/conversation.entity';
import { ConversationParticipant } from './entities/conversation-participant.entity';
import { Message } from './entities/message.entity';
import { Meeting } from './entities/meeting.entity';
import { CommunicationService } from './communication.service';
import { CommunicationController } from './communication.controller';
import { ConversationProvider } from './providers/conversation.provider';
import { MessageProvider } from './providers/message.provider';
import { MeetingProvider } from './providers/meeting.provider';
import { MessagingGateway } from './gateways/messaging.gateway';
import { MessagingRateLimiter } from './gateways/messaging-rate-limiter';
import { AuthModule } from '../auth/auth.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Conversation,
      ConversationParticipant,
      Message,
      Meeting,
    ]),
    AuthModule,
    UserModule,
  ],
  controllers: [CommunicationController],
  providers: [
    CommunicationService,
    ConversationProvider,
    MessageProvider,
    MeetingProvider,
    MessagingGateway,
    MessagingRateLimiter,
  ],
  exports: [CommunicationService],
})
export class CommunicationModule {}
