import { Body, Controller, Delete, HttpCode, HttpStatus } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AccountDeletionService } from './account-deletion.service';
import { DeleteAccountSchema, type DeleteAccountInput } from './dto/delete-account.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly accounts: AccountDeletionService) {}

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  deleteMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: DeleteAccountSchema }) input: DeleteAccountInput,
  ) {
    return this.accounts.deleteAccount(user, input);
  }
}
