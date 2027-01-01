import hasTeamCodeProblem from '../hasTeamCodeProblem';

describe('hasTeamCodeProblem', () => {
  it.each([undefined, null, '', '   '])('flags a missing code: %p', teamCode => {
    expect(hasTeamCodeProblem({ isActive: true, teamCode, teamCodeWarning: false })).toBe(true);
  });

  it('flags a missing code on someone who left this week, like the NO Code option does', () => {
    expect(hasTeamCodeProblem({ isActive: false, teamCode: '' })).toBe(true);
  });

  it('flags a mismatched code only while the person is active', () => {
    const summary = { teamCode: '34NIADM', teamCodeWarning: true };
    expect(hasTeamCodeProblem({ ...summary, isActive: true })).toBe(true);
    expect(hasTeamCodeProblem({ ...summary, isActive: false })).toBe(false);
  });

  it('does not flag a correct code', () => {
    expect(
      hasTeamCodeProblem({ isActive: true, teamCode: '34NiADM', teamCodeWarning: false }),
    ).toBe(false);
  });
});
