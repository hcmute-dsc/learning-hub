import { REQUIRED_ROLES } from '../../../common/auth.decorators';
import {
  AdminCohortsController,
  MyCohortsController,
  TrackCohortController,
} from './cohorts.controller';

describe('cohort endpoints (learning-hub#134)', () => {
  it('keeps managing cohorts to admins and lets any signed-in member join and look', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, AdminCohortsController)).toEqual(['admin']);
    expect(Reflect.getMetadata(REQUIRED_ROLES, TrackCohortController)).toBeUndefined();
    expect(Reflect.getMetadata(REQUIRED_ROLES, MyCohortsController)).toBeUndefined();
  });
});
