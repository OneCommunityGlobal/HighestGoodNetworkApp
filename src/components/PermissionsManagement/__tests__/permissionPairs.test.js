import { permissions } from '../../../utils/permissionKeys';
import { PERMISSION_NEEDS, findMissingNeeds, getNeededBy, getNeeds } from '../permissionPairs';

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
      { key: 'postRole', any: false },
      { key: 'deleteRole', any: false },
    ]);
  });

  it('marks "one of several" needs', () => {
    expect(getNeededBy('getReports')).toEqual([{ key: 'getJobReports', any: true }]);
  });

  it('works both ways for Change User Status and Set Final Day', () => {
    expect(getNeededBy('changeUserStatus')).toEqual([{ key: 'setFinalDay', any: false }]);
    expect(getNeededBy('setFinalDay')).toEqual([{ key: 'changeUserStatus', any: false }]);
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
