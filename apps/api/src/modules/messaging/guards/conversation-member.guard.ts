import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { RequestWithUser } from '../../../common/auth/authenticated-user';
import { ConversationAuthService } from '../conversation-auth.service';

@Injectable()
export class ConversationMemberGuard implements CanActivate {
  constructor(private readonly authorization: ConversationAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<
      RequestWithUser & {
        params?: { id?: string };
        method?: string;
        route?: { path?: string };
      }
    >();
    const conversationId = request.params?.id;
    const userId = request.user?.id;
    if (!conversationId || !userId) return false;

    const routePath = request.route?.path ?? '';
    if (request.method === 'GET' && routePath.endsWith('/messages')) {
      await this.authorization.assertCanReadMessages(userId, conversationId);
    } else if (request.method === 'POST' && routePath.endsWith('/messages')) {
      await this.authorization.assertCanWrite(userId, conversationId);
    } else {
      await this.authorization.assertCanUpdateMemberState(userId, conversationId);
    }
    return true;
  }
}
