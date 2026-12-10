import { permissions } from '../../../utils/permissionKeys';
import {
  PERMISSION_NEEDS,
  describeMissingNeeds,
  describeNeeds,
  findMissingNeeds,
  findMissingNeedsForChange,
  getNeededBy,
  getNeeds,
} from '../permissionPairs';

describe('PERMISSION_NEEDS', () => {
  it('uses only real permission keys', () => {
    Object.entries(PERMISSION_NEEDS).forEach(([key, needs]) => {
      expect(permissions[key]).toBe(key);
      (needs.all || needs.any).forEach(needed => expect(permissions[needed]).toBe(needed));
    });
  });

  it('gives each entry either all or any, not both', () => {
    Object.values(PERMISSION_NEEDS).forEach(needs => {
      expect(Boolean(needs.all) !== Boolean(needs.any)).toBe(true);
    });
  });
});

describe('getNeeds', () => {
  it('returns what a permission needs', () => {
    expect(getNeeds('postRole')).toEqual({ all: ['putRole'] });
  });

  it('returns null for a permission that needs nothing else', () => {
    expect(getNeeds('putRole')).toBeNull();
  });
});

describe('getNeededBy', () => {
  it('lists the permissions that need this one', () => {
    expect(getNeededBy('putRole')).toEqual([
      { key: 'postRole', any: false, partial: false },
      { key: 'deleteRole', any: false, partial: false },
    ]);
  });

  it('marks "one of several" needs', () => {
    expect(getNeededBy('getReports')).toEqual([
      { key: 'getJobReports', any: true, partial: false },
    ]);
  });

  it('marks needs that cover only part of a permission', () => {
    expect(getNeededBy('putProject')).toEqual([
      { key: 'deleteProject', any: false, partial: true },
    ]);
  });

  it('works both ways for Change User Status and Set Final Day', () => {
    expect(getNeededBy('changeUserStatus')).toEqual([
      { key: 'setFinalDay', any: false, partial: false },
    ]);
    expect(getNeededBy('setFinalDay')).toEqual([
      { key: 'changeUserStatus', any: false, partial: false },
    ]);
  });
});

describe('findMissingNeeds', () => {
  it('returns what is missing', () => {
    expect(findMissingNeeds(['issueBlueSquare', 'addInfringements'])).toEqual([
      { key: 'addInfringements', missing: ['putUserProfile'], any: false },
      { key: 'issueBlueSquare', missing: ['issueTrackingWarnings'], any: false },
    ]);
  });

  it('returns nothing when everything needed is there', () => {
    expect(findMissingNeeds(['postRole', 'deleteRole', 'putRole'])).toEqual([]);
  });

  it('is happy with one of several', () => {
    expect(findMissingNeeds(['getJobReports', 'getReports'])).toEqual([]);
    expect(findMissingNeeds(['importTask', 'suggestTask'])).toEqual([]);
  });

  it('lists every option when none of several is there', () => {
    expect(findMissingNeeds(['assignTeamToUsers'])).toEqual([
      { key: 'assignTeamToUsers', missing: ['getUserProfiles', 'putUserProfile'], any: true },
    ]);
  });

  it('skips partial needs', () => {
    expect(findMissingNeeds(['editTeamCode', 'putUserProfileImportantInfo'])).toEqual([]);
  });

  it('treats a missing list as empty', () => {
    expect(findMissingNeeds(undefined)).toEqual([]);
    expect(findMissingNeeds(null)).toEqual([]);
  });
});

describe('findMissingNeedsForChange', () => {
  it('flags a permission added without what it needs', () => {
    expect(findMissingNeedsForChange([], ['deleteUserProfile'])).toEqual([
      { key: 'deleteUserProfile', missing: ['getUserProfiles'], any: false },
    ]);
  });

  it('flags a needed permission removed while the one that needs it stays', () => {
    const saved = ['deleteUserProfile', 'getUserProfiles'];
    expect(findMissingNeedsForChange(saved, ['deleteUserProfile'])).toEqual([
      { key: 'deleteUserProfile', missing: ['getUserProfiles'], any: false },
    ]);
  });

  it('leaves an older gap alone when the change has nothing to do with it', () => {
    const saved = ['scheduleMeetings'];
    expect(findMissingNeedsForChange(saved, ['scheduleMeetings', 'putRole'])).toEqual([]);
  });

  it('is fine when both are added or both are removed', () => {
    expect(findMissingNeedsForChange([], ['deleteUserProfile', 'getUserProfiles'])).toEqual([]);
    expect(findMissingNeedsForChange(['deleteUserProfile', 'getUserProfiles'], [])).toEqual([]);
  });

  it('flags removing the last of several options', () => {
    expect(findMissingNeedsForChange(['getJobReports', 'getReports'], ['getJobReports'])).toEqual([
      { key: 'getJobReports', missing: ['getReports', 'getWeeklySummaries'], any: true },
    ]);
  });

  it('skips partial needs', () => {
    expect(findMissingNeedsForChange([], ['deleteProject'])).toEqual([]);
  });
});

describe('describeMissingNeeds', () => {
  const labelOf = key => `<${key}>`;

  it('writes one sentence per missing need', () => {
    expect(
      describeMissingNeeds(
        [
          { key: 'deleteUserProfile', missing: ['getUserProfiles'], any: false },
          { key: 'issueBlueSquare', missing: ['issueTrackingWarnings', 'addInfringements'] },
        ],
        labelOf,
      ),
    ).toEqual([
      '<deleteUserProfile> also needs <getUserProfiles>.',
      '<issueBlueSquare> also needs <issueTrackingWarnings> and <addInfringements>.',
    ]);
  });

  it('says "one of" for several options', () => {
    expect(
      describeMissingNeeds(
        [{ key: 'getJobReports', missing: ['getReports', 'getWeeklySummaries'], any: true }],
        labelOf,
      ),
    ).toEqual(['<getJobReports> also needs one of: <getReports>; <getWeeklySummaries>.']);
  });
});

describe('describeNeeds', () => {
  it('gives the needs line and the needed-by line', () => {
    expect(describeNeeds('changeUserStatus')).toEqual([
      'Needs: setFinalDay',
      'Needed by: setFinalDay',
    ]);
  });

  it('notes partial needs and "one of several" options', () => {
    expect(describeNeeds('deleteProject')).toEqual(['Needs: putProject (for part of it)']);
    expect(describeNeeds('getReports')).toEqual([
      'Needed by: getJobReports (one of several options)',
    ]);
    expect(describeNeeds('getJobReports')).toEqual([
      'Needs one of: getReports; getWeeklySummaries',
    ]);
  });

  it('is empty for a permission with no pairs', () => {
    expect(describeNeeds('seeUsersInDashboard')).toEqual([]);
  });
});
