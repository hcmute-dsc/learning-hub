import { REQUIRED_ROLES } from '../../common/auth.decorators';
import {
  AdminMentorApplicationsController,
  MentorTraineeController,
  MyMentorPathController,
} from './mentor-path.controller';

describe('MentorPathModule access', () => {
  it('keeps decisions to admins', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, AdminMentorApplicationsController)).toEqual([
      'admin',
    ]);
  });

  it('lets any signed-in member read their own path and apply, and see the trainee label', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, MyMentorPathController)).toBeUndefined();
    expect(Reflect.getMetadata(REQUIRED_ROLES, MyMentorPathController.prototype.apply)).toBe(
      undefined,
    );
    expect(Reflect.getMetadata(REQUIRED_ROLES, MentorTraineeController)).toBeUndefined();
  });
});
