/**
 * Base Resource Ownership Guard
 * 
 * Abstract guard that checks if the authenticated user owns a resource.
 * Extend this for specific resource types (Activity, Profile, etc.)
 * 
 * Usage:
 * ```typescript
 * @Injectable()
 * export class ActivityOwnerGuard extends ResourceOwnerGuard {
 *   constructor(private activitiesService: ActivitiesService) {
 *     super();
 *   }
 * 
 *   protected async getResourceOwnerId(resourceId: string): Promise<string | null> {
 *     const activity = await this.activitiesService.findOne(resourceId);
 *     return activity?.hostUserId || null;
 *   }
 * 
 *   protected getResourceIdFromRequest(request: any): string {
 *     return request.params.id;
 *   }
 * }
 * ```
 */

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

@Injectable()
export abstract class ResourceOwnerGuard implements CanActivate {
  /**
   * Get the owner user ID of the resource
   * @param resourceId The ID of the resource to check
   * @returns The user ID of the owner, or null if not found
   */
  protected abstract getResourceOwnerId(resourceId: string): Promise<string | null>;

  /**
   * Get the resource ID from the HTTP request
   * Override this if the resource ID is not in `request.params.id`
   */
  protected getResourceIdFromRequest(request: { params?: { id?: string } }): string {
    return request.params?.id ?? '';
  }

  /**
   * Get the error message shown when user is not the owner
   * Override to customize per resource type
   */
  protected getForbiddenMessage(): string {
    return 'You do not have permission to access this resource';
  }

  /**
   * Get the error message shown when resource is not found
   * Override to customize per resource type
   */
  protected getNotFoundMessage(): string {
    return 'Resource not found';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.id) {
      throw new ForbiddenException('Authentication required');
    }

    const resourceId = this.getResourceIdFromRequest(request);
    
    if (!resourceId) {
      throw new ForbiddenException('Resource ID required');
    }

    const ownerId = await this.getResourceOwnerId(resourceId);

    if (!ownerId) {
      throw new NotFoundException(this.getNotFoundMessage());
    }

    if (ownerId !== user.id) {
      throw new ForbiddenException(this.getForbiddenMessage());
    }

    return true;
  }
}
